import { ALLOWED, detectKind, esTextoPlano, resolverTipo } from './file-type';

const b = (...parts: (number[] | string | Buffer)[]) =>
  Buffer.concat(parts.map((p) => (typeof p === 'string' ? Buffer.from(p, 'latin1') : Buffer.from(p as any))));
const pad = Buffer.alloc(32, 1);

describe('detección por magic bytes', () => {
  it.each([
    ['pdf', b('%PDF-1.7', pad)],
    ['png', b([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], pad)],
    ['jpeg', b([0xff, 0xd8, 0xff, 0xe0], pad)],
    ['webp', b('RIFF', [0, 0, 0, 0], 'WEBP', pad)],
    ['wav', b('RIFF', [0, 0, 0, 0], 'WAVE', pad)],
    ['mp4', b([0, 0, 0, 0x18], 'ftypisom', pad)],
    ['zip', b([0x50, 0x4b, 0x03, 0x04], pad)],
    ['mp3', b('ID3', pad)],
    ['mp3', b([0xff, 0xfb, 0x90, 0x00], pad)],
    ['txt', Buffer.from('Hola mundo, canción', 'utf8')],
  ])('%s', (kind, buf) => {
    expect(detectKind(buf)).toBe(kind);
  });

  it('binarios desconocidos o ejecutables no se detectan como texto', () => {
    expect(detectKind(b('MZ', pad, [0, 0]))).toBeNull();
    expect(detectKind(b([0x7f], 'ELF', [0, 1, 2]))).toBeNull();
    expect(esTextoPlano(Buffer.alloc(0))).toBe(false);
    expect(esTextoPlano(b([0xff, 0xfe, 0xfd]))).toBe(false);
  });

  it('texto UTF-8 cortado en medio de un carácter se tolera', () => {
    const e = Buffer.from('a'.repeat(4095) + 'ñ', 'utf8').subarray(0, 4096); // 'ñ' partido en el byte 4096
    expect(e.length).toBe(4096);
    expect(esTextoPlano(e)).toBe(true);
    expect(esTextoPlano(Buffer.from([0x61, 0xc3]))).toBe(false); // archivo corto realmente inválido
  });
});

describe('resolverTipo (extensión + contenido real)', () => {
  const png = b([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], pad);
  const jpg = b([0xff, 0xd8, 0xff, 0xe0], pad);
  it('acepta cuando coinciden y fija el Content-Type desde el contenido', () => {
    expect(resolverTipo('a.PNG', png)).toEqual({ ext: 'png', contentType: 'image/png' });
    expect(resolverTipo('a.jpg', jpg)).toEqual({ ext: 'jpg', contentType: 'image/jpeg' });
    expect(resolverTipo('a.jpeg', jpg)).toEqual({ ext: 'jpeg', contentType: 'image/jpeg' });
    expect(resolverTipo('a.m4a', b([0, 0, 0, 0x18], 'ftypM4A ', pad))).toEqual({ ext: 'm4a', contentType: 'audio/mp4' });
    expect(resolverTipo('a.mp4', b([0, 0, 0, 0x18], 'ftypisom', pad))).toEqual({ ext: 'mp4', contentType: 'video/mp4' });
  });
  it('rechaza discrepancias y extensiones fuera de la lista', () => {
    expect(resolverTipo('a.png', jpg)).toHaveProperty('error');
    expect(resolverTipo('a.pdf', png)).toHaveProperty('error');
    expect(resolverTipo('a.png', b('MZ', pad))).toHaveProperty('error');
    expect(resolverTipo('a.exe', b('MZ', pad))).toHaveProperty('error');
    expect(resolverTipo('sinextension', png)).toHaveProperty('error');
    expect(resolverTipo('a.svg', b('<svg/>'))).toHaveProperty('error');
  });
  it('webm y ogg ya no se permiten', () => {
    expect(ALLOWED.webm).toBeUndefined();
    expect(ALLOWED.ogg).toBeUndefined();
    expect(resolverTipo('a.webm', b([0x1a, 0x45, 0xdf, 0xa3], pad))).toHaveProperty('error');
    expect(resolverTipo('a.ogg', b('OggS', pad))).toHaveProperty('error');
  });
  it('otros Office se rechazan con mensaje claro', () => {
    for (const e of ['doc', 'ppt', 'pptx', 'xls', 'xlsx', 'odt', 'ods', 'odp', 'rtf']) {
      expect(resolverTipo(`a.${e}`, b([0x50, 0x4b, 0x03, 0x04], pad))).toEqual({
        error: 'Por ahora solo se aceptan Word (.docx). Guarda el archivo como PDF y súbelo de nuevo.',
      });
    }
  });
  it('docx: exige zip real y declara text/html', () => {
    expect(resolverTipo('a.docx', b([0x50, 0x4b, 0x03, 0x04], pad))).toEqual({ ext: 'docx', contentType: 'text/html' });
    expect(resolverTipo('a.docx', b('%PDF-1.7', pad))).toHaveProperty('error');
  });
  it('tipos permitidos', () => {
    expect(Object.keys(ALLOWED).sort()).toEqual(['docx', 'jpeg', 'jpg', 'm4a', 'mp3', 'mp4', 'pdf', 'png', 'txt', 'wav', 'webp']);
  });
});
