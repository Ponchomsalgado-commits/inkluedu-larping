import { ALFABETO, crearCodigo, insertarConCodigoUnico, largoCodigo } from './codes';

describe('generador de códigos de unión', () => {
  it('usa el alfabeto sin 0, O, 1, I, L', () => {
    expect(ALFABETO).toHaveLength(31);
    for (const c of '01OIL') expect(ALFABETO).not.toContain(c);
    for (let i = 0; i < 200; i++) expect(crearCodigo(6)).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/);
  });

  it('GRUPO usa 6 caracteres e INDIVIDUAL 5', () => {
    expect(largoCodigo('GRUPO')).toBe(6);
    expect(largoCodigo('INDIVIDUAL')).toBe(5);
  });

  it('usa un generador aleatorio inyectable (crypto.randomInt por defecto)', () => {
    let calls = 0;
    const code = crearCodigo(4, (max) => {
      expect(max).toBe(31);
      return calls++;
    });
    expect(code).toBe('ABCD');
  });

  it('la distribución cubre muchos símbolos distintos (no es constante)', () => {
    const seen = new Set(Array.from({ length: 50 }, () => crearCodigo(6)).join(''));
    expect(seen.size).toBeGreaterThan(20);
  });

  it('reintenta ante colisión UNIQUE y devuelve el primer insert exitoso', async () => {
    const uniq = Object.assign(new Error('dup'), { code: 'P2002' });
    let n = 0;
    const r = await insertarConCodigoUnico('GRUPO', async (codigo) => {
      if (++n < 3) throw uniq;
      return codigo;
    });
    expect(n).toBe(3);
    expect(r).toHaveLength(6);
  });

  it('se rinde tras 5 intentos de colisión', async () => {
    const uniq = Object.assign(new Error('dup'), { code: 'P2002' });
    let n = 0;
    await expect(insertarConCodigoUnico('INDIVIDUAL', async () => { n++; throw uniq; })).rejects.toThrow('No se pudo generar un código único');
    expect(n).toBe(5);
  });

  it('NO reintenta errores que no son UNIQUE', async () => {
    let n = 0;
    await expect(insertarConCodigoUnico('GRUPO', async () => { n++; throw new Error('conexión caída'); })).rejects.toThrow('conexión caída');
    expect(n).toBe(1);
  });
});
