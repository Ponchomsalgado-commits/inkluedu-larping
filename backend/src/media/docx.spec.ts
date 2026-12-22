import JSZip from 'jszip';
import { convertDocxToHtml, decodificarEntidades, descomprimeDentroDelLimite, sanitizeHtml, tamanoDescomprimido } from './docx';

async function docxMinimo(texto: string, extra = '') {
  const z = new JSZip();
  z.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
  z.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
  z.file('word/document.xml', `<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>${texto}</w:t></w:r></w:p>${extra}</w:body></w:document>`);
  return z.generateAsync({ type: 'nodebuffer' });
}

describe('convertDocxToHtml', () => {
  it('convierte un docx mínimo a HTML', async () => {
    const html = (await convertDocxToHtml(await docxMinimo('Hola clase &lt;&amp;&gt; ñ'))).toString('utf8');
    expect(html).toContain('<p>Hola clase &lt;&amp;&gt; ñ</p>');
    expect(html.startsWith('<!DOCTYPE html>')).toBe(true);
  });
  it('rechaza lo que no es zip', async () => {
    await expect(convertDocxToHtml(Buffer.from('%PDF-1.7 xxxx'))).rejects.toMatchObject({ code: 'UNSUPPORTED_FILE' });
  });
  it('rechaza zip que no es docx', async () => {
    const z = new JSZip();
    z.file('a.txt', 'hola');
    await expect(convertDocxToHtml(await z.generateAsync({ type: 'nodebuffer' }))).rejects.toMatchObject({ code: 'UNSUPPORTED_FILE' });
  });
  it('rechaza más de 25 MB', async () => {
    const big = Buffer.alloc(25 * 1024 * 1024 + 1);
    big.write('PK\x03\x04', 0, 'latin1');
    await expect(convertDocxToHtml(big)).rejects.toMatchObject({ code: 'UNSUPPORTED_FILE' });
  });
});

/** Cambia a 1 byte el tamaño descomprimido declarado en el directorio central (la bomba «miente»). */
function falsificarTamanos(zip: Buffer): Buffer {
  const b = Buffer.from(zip);
  let eocd = b.length - 22;
  while (b.readUInt32LE(eocd) !== 0x06054b50) eocd--;
  const n = b.readUInt16LE(eocd + 10);
  let p = b.readUInt32LE(eocd + 16);
  for (let i = 0; i < n; i++) {
    b.writeUInt32LE(1, p + 24);
    p += 46 + b.readUInt16LE(p + 28) + b.readUInt16LE(p + 30) + b.readUInt16LE(p + 32);
  }
  return b;
}

describe('zip bomb', () => {
  it('rechaza una bomba cuyo directorio declara tamaños falsos (se mide al descomprimir)', async () => {
    const z = new JSZip();
    z.file('word/relleno.bin', Buffer.alloc(101 * 1024 * 1024));
    const bomba = falsificarTamanos(await z.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }));
    expect(tamanoDescomprimido(bomba)).toBeLessThan(1000); // el chequeo declarado se deja engañar...
    expect(await descomprimeDentroDelLimite(bomba)).toBe(false); // ...el real no
    await expect(convertDocxToHtml(bomba)).rejects.toMatchObject({ code: 'UNSUPPORTED_FILE' });
  }, 60000);
  it('descomprimeDentroDelLimite respeta el tope y acepta lo normal', async () => {
    const z = new JSZip();
    z.file('a.bin', Buffer.alloc(2 * 1024 * 1024));
    const zip = await z.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
    expect(await descomprimeDentroDelLimite(zip, 1024 * 1024)).toBe(false);
    expect(await descomprimeDentroDelLimite(zip, 3 * 1024 * 1024)).toBe(true);
    expect(await descomprimeDentroDelLimite(await docxMinimo('hola'))).toBe(true);
    expect(await descomprimeDentroDelLimite(Buffer.from('no es un zip'))).toBe(false);
  });
  it('un docx con entradas sin comprimir (stored) también cuenta', async () => {
    const z = new JSZip();
    z.file('a.bin', Buffer.alloc(2 * 1024 * 1024), { compression: 'STORE' });
    const zip = await z.generateAsync({ type: 'nodebuffer' });
    expect(await descomprimeDentroDelLimite(zip, 1024 * 1024)).toBe(false);
  });
  it('rechaza un docx que descomprime a más de 100 MB', async () => {
    const z = new JSZip();
    z.file('word/relleno.bin', Buffer.alloc(101 * 1024 * 1024));
    const bomba = await z.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
    expect(bomba.length).toBeLessThan(1024 * 1024); // pequeño comprimido
    await expect(convertDocxToHtml(bomba)).rejects.toMatchObject({ code: 'UNSUPPORTED_FILE' });
  });
  it('un docx normal pasa y su tamaño descomprimido se calcula', async () => {
    const d = await docxMinimo('hola');
    expect(tamanoDescomprimido(d)).toBeGreaterThan(100);
    expect(tamanoDescomprimido(d)).toBeLessThan(5000);
    expect((await convertDocxToHtml(d)).toString('utf8')).toContain('hola');
  });
  it('zip truncado -> null', async () => {
    const d = await docxMinimo('hola');
    expect(tamanoDescomprimido(d.subarray(0, d.length - 30))).toBeNull();
  });
});

describe('sanitizeHtml', () => {
  it('quita script, on* y javascript:', () => {
    const out = sanitizeHtml(
      '<p onclick="x()">a</p><script>alert(1)</script><a href="java\tscript:alert(1)">l</a><a href=\'JavaScript:1\'>m</a><img src="x" onerror=alert(1)><iframe src="http://x"></iframe><a href="https://ok.com">ok</a><img src="data:image/png;base64,AAAA">',
    );
    expect(out).not.toMatch(/<script|onclick|onerror|javascript:|<iframe/i);
    expect(out).toContain('https://ok.com');
    expect(out).toContain('data:image/png;base64,AAAA');
  });

  it('no toca el texto del documento (palabras que parecen on*=)', () => {
    const t = '<p>La onda = v/f y la once = 11; online=1 only = 2</p>';
    expect(sanitizeHtml(t)).toBe(t);
  });

  it('neutraliza href/src sin comillas', () => {
    const out = sanitizeHtml('<a href=javascript:alert(1)>x</a><img src=x onerror=alert(1)>');
    expect(out).not.toMatch(/javascript:|onerror/i);
  });

  it('no se deja engañar por entidades HTML en el esquema (&#x61;, &#106;, &colon;, &Tab;, doble codificación)', () => {
    const casos = [
      '<a href="jav&#x61;script:alert(1)">x</a>',
      '<a href="&#106;avascript:alert(1)">x</a>',
      '<a href="javascript&colon;alert(1)">x</a>',
      '<a href="java&Tab;script:alert(1)">x</a>',
      '<a href="java&NewLine;script:alert(1)">x</a>',
      '<a href="&amp;#106;avascript:alert(1)">x</a>',
      '<a href=" \u0001javascript:alert(1)">x</a>',
      '<a href="&#0000106avascript:alert(1)">x</a>',
      '<img src="data&colon;text/html;base64,PHNjcmlwdD4=">',
    ];
    for (const c of casos) expect(sanitizeHtml(c)).toMatch(/(href|src)=""/);
  });

  it('deja intactos los enlaces legítimos con entidades (p. ej. & en la consulta)', () => {
    const t = '<a href="https://ok.com/?a=1&amp;b=2">ok</a>';
    expect(sanitizeHtml(t)).toBe(t);
  });
});

describe('decodificarEntidades', () => {
  it('decodifica numéricas, hexadecimales y nombradas', () => {
    expect(decodificarEntidades('&#106;&#x61;v&colon;')).toBe('jav:');
    expect(decodificarEntidades('&amp;#106;')).toBe('j');
    expect(decodificarEntidades('texto &desconocida; igual')).toBe('texto &desconocida; igual');
  });
});
