import { stripCorrecta } from './strip';

describe('stripCorrecta', () => {
  it('elimina `correcta` en cualquier nivel sin mutar el original', () => {
    const original = { preguntas: [{ id: 'q1', opciones: [{ id: 0, texto: 'a', correcta: true }, { id: 1, texto: 'b', correcta: false }] }], extra: { correcta: 1, ok: [{ correcta: 2, x: 1 }] } };
    const copia = JSON.parse(JSON.stringify(original));
    const r = stripCorrecta(original);
    expect(JSON.stringify(r)).not.toContain('correcta');
    expect(r.preguntas[0].opciones[0]).toEqual({ id: 0, texto: 'a' });
    expect((r as any).extra.ok[0]).toEqual({ x: 1 });
    expect(original).toEqual(copia);
  });
  it('tolera null y primitivos', () => {
    expect(stripCorrecta(null)).toBeNull();
    expect(stripCorrecta(5)).toBe(5);
    expect(stripCorrecta('correcta')).toBe('correcta');
  });
});
