/** Detección del tipo real por magic bytes (no se confía en extensión ni en Content-Type del cliente). */
export type DetectedKind = 'pdf' | 'png' | 'jpeg' | 'webp' | 'wav' | 'mp4' | 'mp3' | 'txt' | 'zip';

/** extensión permitida -> tipos reales aceptados + Content-Type que se guarda. */
export const ALLOWED: Record<string, { kinds: DetectedKind[]; contentType: string }> = {
  pdf: { kinds: ['pdf'], contentType: 'application/pdf' },
  // docx: se convierte a HTML al subirlo (ver docx.ts); el contentType final es text/html.
  docx: { kinds: ['zip'], contentType: 'text/html' },
  txt: { kinds: ['txt'], contentType: 'text/plain' },
  png: { kinds: ['png'], contentType: 'image/png' },
  jpg: { kinds: ['jpeg'], contentType: 'image/jpeg' },
  jpeg: { kinds: ['jpeg'], contentType: 'image/jpeg' },
  webp: { kinds: ['webp'], contentType: 'image/webp' },
  mp4: { kinds: ['mp4'], contentType: 'video/mp4' },
  mp3: { kinds: ['mp3'], contentType: 'audio/mpeg' },
  m4a: { kinds: ['mp4'], contentType: 'audio/mp4' },
  wav: { kinds: ['wav'], contentType: 'audio/wav' },
};

const ascii = (b: Buffer, from: number, to: number) => b.subarray(from, to).toString('latin1');

export function detectKind(buf: Buffer): DetectedKind | null {
  if (buf.length >= 5 && ascii(buf, 0, 5) === '%PDF-') return 'pdf';
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpeg';
  if (buf.length >= 12 && ascii(buf, 0, 4) === 'RIFF') {
    const f = ascii(buf, 8, 12);
    if (f === 'WEBP') return 'webp';
    if (f === 'WAVE') return 'wav';
  }
  if (buf.length >= 12 && ascii(buf, 4, 8) === 'ftyp') return 'mp4';
  if (buf.length >= 4 && buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04) return 'zip';
  if (buf.length >= 3 && ascii(buf, 0, 3) === 'ID3') return 'mp3';
  if (buf.length >= 2 && buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0) return 'mp3';
  if (esTextoPlano(buf)) return 'txt';
  return null;
}

/** Texto: sin bytes nulos y UTF-8 válido (tolera un carácter cortado al final de la muestra). */
export function esTextoPlano(buf: Buffer): boolean {
  if (buf.length === 0 || buf.includes(0)) return false;
  // Solo si la muestra pudo quedar cortada (4096 bytes) se tolera un carácter multibyte partido.
  const maxTrim = buf.length >= 4096 ? 3 : 0;
  for (let trim = 0; trim <= maxTrim; trim++) {
    try {
      new TextDecoder('utf-8', { fatal: true }).decode(buf.subarray(0, buf.length - trim));
      return true;
    } catch {
      /* intenta recortar un posible carácter multibyte partido */
    }
  }
  return false;
}

/** Otros formatos de Office/OpenDocument: no se aceptan (solo .docx). */
export const OFFICE_NO_SOPORTADO = ['doc', 'ppt', 'pptx', 'xls', 'xlsx', 'odt', 'ods', 'odp', 'rtf'];
export const MSG_OFFICE = 'Por ahora solo se aceptan Word (.docx). Guarda el archivo como PDF y súbelo de nuevo.';

/** Content-Type de los objetos que genera el backend (no están en ALLOWED por extensión de subida). */
export const CONTENT_TYPE_POR_EXT: Record<string, string> = {
  html: 'text/html; charset=utf-8',
  url: 'text/uri-list; charset=utf-8',
};

export const extensionDe = (name: string) => {
  const i = name.lastIndexOf('.');
  return i < 0 ? '' : name.slice(i + 1).toLowerCase();
};

/** Devuelve el Content-Type confiable o lanza mensaje de error. */
export function resolverTipo(name: string, head: Buffer): { ext: string; contentType: string } | { error: string } {
  const ext = extensionDe(name);
  const rule = ALLOWED[ext];
  if (OFFICE_NO_SOPORTADO.includes(ext)) return { error: MSG_OFFICE };
  if (!rule) return { error: `Formato no permitido (.${ext || 'sin extensión'})` };
  const kind = detectKind(head);
  if (!kind || !rule.kinds.includes(kind)) return { error: 'El contenido del archivo no coincide con su extensión' };
  return { ext, contentType: rule.contentType };
}
