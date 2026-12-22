import { promisify } from 'node:util';
import { inflateRaw } from 'node:zlib';
import { badRequest } from '../common/app-exception';

const inflateRawAsync = promisify(inflateRaw);

export const MAX_DOCX_BYTES = 25 * 1024 * 1024;
export const MAX_HTML_BYTES = 10 * 1024 * 1024;
/** Tope del contenido ya descomprimido (un docx real con muchas fotos rara vez pasa de 60 MB). */
export const MAX_DOCX_DESCOMPRIMIDO = 100 * 1024 * 1024;

export const unsupportedDocx = (detail: string) =>
  badRequest(detail, [{ field: 'file', message: detail }], 'UNSUPPORTED_FILE');

/** Saneado explícito del HTML: sin <script>/<style externo>/<iframe>..., sin atributos on*, sin javascript:. */
export function sanitizeHtml(html: string): string {
  const out = html
    .replace(/<\s*(script|iframe|object|embed|link|meta|base|form)\b[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
    .replace(/<\s*\/?\s*(script|iframe|object|embed|link|meta|base|form)\b[^>]*>/gi, '');
  // La limpieza de atributos se aplica SOLO dentro de las etiquetas: el texto del documento no se toca
  // (si no, «la onda = v/f» perdería palabras por parecerse a onclick=...).
  return out.replace(/<[a-zA-Z][^>]*>/g, limpiarEtiqueta);
}

const ENTIDADES_NOMBRADAS: Record<string, string> = {
  colon: ':', tab: '\t', newline: '\n', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0', sol: '/', lpar: '(', rpar: ')',
};

/** Decodifica entidades HTML (numéricas y las nombradas que importan) como lo haría el navegador. */
export function decodificarEntidades(v: string): string {
  let prev: string;
  let cur = v;
  // Varias pasadas: «&amp;#x61;» -> «&#x61;» -> «a» no debe colarse por doble codificación.
  do {
    prev = cur;
    cur = cur.replace(/&(?:#[xX]([0-9a-fA-F]+)|#([0-9]+)|([a-zA-Z]+));?/g, (m, hex, dec, nom) => {
      if (hex || dec) {
        const n = hex ? parseInt(hex, 16) : parseInt(dec, 10);
        return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
      }
      return ENTIDADES_NOMBRADAS[String(nom).toLowerCase()] ?? m;
    });
  } while (cur !== prev);
  return cur;
}

function limpiarEtiqueta(tag: string): string {
  return (
    tag
      // atributos on*="..." (con o sin comillas)
      .replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
      // href/src/... con javascript: o data: que no sea imagen -> vacío. El valor se compara YA
      // decodificado (el navegador decodifica entidades como &#x61; o &colon; antes de leer el esquema).
      .replace(/\b(href|src|xlink:href|action|formaction)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi, (m, attr, a, b, c) => {
        const v = decodificarEntidades(String(a ?? b ?? c ?? '')).replace(/[\u0000-\u0020\u007f-\u009f]/g, '').toLowerCase();
        return /^(javascript|vbscript):/.test(v) || /^data:(?!image\/(png|jpe?g|gif|webp|bmp|svg\+xml);base64,)/.test(v)
          ? `${attr}=""`
          : m;
      })
  );
}

/**
 * Suma los tamaños DESCOMPRIMIDOS declarados en el directorio central del zip, sin descomprimir nada.
 * Devuelve null si el zip está corrupto/truncado o usa zip64 (no se admite en un docx normal).
 * Protege contra «zip bombs»: un docx de pocos KB que descomprime a cientos de MB.
 */
export function tamanoDescomprimido(buf: Buffer): number | null {
  const minEocd = 22;
  let eocd = -1;
  for (let i = buf.length - minEocd; i >= Math.max(0, buf.length - minEocd - 65535); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) return null;
  const entradas = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  if (entradas === 0xffff || p === 0xffffffff) return null;
  let total = 0;
  for (let n = 0; n < entradas; n++) {
    if (p + 46 > buf.length || buf.readUInt32LE(p) !== 0x02014b50) return null;
    const sin = buf.readUInt32LE(p + 24);
    if (sin === 0xffffffff) return null;
    total += sin;
    p += 46 + buf.readUInt16LE(p + 28) + buf.readUInt16LE(p + 30) + buf.readUInt16LE(p + 32);
  }
  return total;
}

/**
 * Descomprime de verdad cada entrada del zip con un tope TOTAL (los tamaños declarados en el zip se pueden falsificar).
 * Devuelve false si el contenido real supera `limite` o si el zip está dañado. Asíncrono para no bloquear el servidor.
 */
export async function descomprimeDentroDelLimite(buf: Buffer, limite = MAX_DOCX_DESCOMPRIMIDO): Promise<boolean> {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 22 - 65535); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) return false;
  const entradas = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  let restante = limite;
  try {
    for (let n = 0; n < entradas; n++) {
      if (p + 46 > buf.length || buf.readUInt32LE(p) !== 0x02014b50) return false;
      const metodo = buf.readUInt16LE(p + 10);
      const comprimido = buf.readUInt32LE(p + 20);
      const local = buf.readUInt32LE(p + 42);
      p += 46 + buf.readUInt16LE(p + 28) + buf.readUInt16LE(p + 30) + buf.readUInt16LE(p + 32);
      if (local + 30 > buf.length || buf.readUInt32LE(local) !== 0x04034b50) return false;
      const ini = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
      if (ini + comprimido > buf.length) return false;
      const datos = buf.subarray(ini, ini + comprimido);
      if (metodo === 0) restante -= datos.length;
      else if (metodo === 8) restante -= (await inflateRawAsync(datos, { maxOutputLength: Math.max(restante, 1) + 1 })).length;
      else return false;
      if (restante < 0) return false;
    }
  } catch {
    return false; // dato corrupto o salida mayor que el tope (ERR_BUFFER_TOO_LARGE)
  }
  return true;
}

// Una conversión a la vez (cola en memoria) para no disparar la RAM.
let cola: Promise<unknown> = Promise.resolve();
const enCola = <T>(fn: () => Promise<T>): Promise<T> => {
  const r = cola.then(fn, fn);
  cola = r.catch(() => undefined);
  return r;
};

/** Convierte un .docx (Buffer) a HTML sanitizado. Lanza UNSUPPORTED_FILE (400) si es inválido. */
export async function convertDocxToHtml(buf: Buffer): Promise<Buffer> {
  if (buf.length > MAX_DOCX_BYTES) throw unsupportedDocx('El archivo Word supera 25 MB');
  if (buf.length < 4 || !(buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04)) {
    throw unsupportedDocx('El archivo no es un documento Word (.docx) válido');
  }
  const descomprimido = tamanoDescomprimido(buf);
  if (descomprimido === null) throw unsupportedDocx('El archivo no es un documento Word (.docx) válido');
  if (descomprimido > MAX_DOCX_DESCOMPRIMIDO) {
    throw unsupportedDocx('El documento Word es demasiado grande al abrirse. Guárdalo como PDF.');
  }
  // Comprobación real: lo declarado en el zip puede mentir.
  if (!(await descomprimeDentroDelLimite(buf))) {
    throw unsupportedDocx('El documento Word es demasiado grande al abrirse o está dañado. Guárdalo como PDF.');
  }
  return enCola(async () => {
    // Fuera del try: si falta el módulo debe verse como error del servidor, no como «docx inválido».
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mammoth = require('mammoth');
    let html: string;
    try {
      const r = await mammoth.convertToHtml({ buffer: buf });
      html = r.value as string;
    } catch {
      throw unsupportedDocx('No se pudo leer el documento Word. Verifica que sea un .docx válido o guárdalo como PDF.');
    }
    const doc = `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body>${sanitizeHtml(html)}</body></html>`;
    const out = Buffer.from(doc, 'utf8');
    if (out.length > MAX_HTML_BYTES) throw unsupportedDocx('El documento Word convertido supera 10 MB (demasiadas imágenes). Guárdalo como PDF.');
    return out;
  });
}
