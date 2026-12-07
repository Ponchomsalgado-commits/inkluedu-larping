import { validarPreguntas } from './validarPreguntas';
import { contenidoValido } from '../../test/fixtures';

const msgs = (c, l) => validarPreguntas(c, l).map((e) => e.message).join(' | ');

describe('validarPreguntas', () => {
  it('acepta contenido válido', () => expect(validarPreguntas(contenidoValido())).toEqual([]));

  it('exige estructura', () => expect(validarPreguntas({})).toHaveLength(1));

  it('límites de cantidad de preguntas', () => {
    const c = contenidoValido();
    c.preguntas.pop();
    expect(msgs(c)).toMatch(/al menos 3/);
    const g = { preguntas: Array.from({ length: 11 }, (_, i) => ({ ...contenidoValido().preguntas[0], id: `q${i + 1}` })) };
    expect(msgs(g)).toMatch(/Máximo 10/);
  });

  it('exige exactamente una correcta (0 o 2 fallan)', () => {
    const c = contenidoValido();
    c.preguntas[0].opciones[0].correcta = false;
    expect(validarPreguntas(c)[0].field).toBe('/preguntas/0/opciones');
    const d = contenidoValido();
    d.preguntas[1].opciones[1].correcta = true;
    expect(msgs(d)).toMatch(/Pregunta 2: marca exactamente una/);
  });

  it('textos vacíos y demasiado largos', () => {
    const c = contenidoValido();
    c.preguntas[0].pregunta = '  ';
    c.preguntas[1].opciones[0].texto = 'x'.repeat(81);
    const e = validarPreguntas(c).map((x) => x.field);
    expect(e).toContain('/preguntas/0/pregunta');
    expect(e).toContain('/preguntas/1/opciones/0/texto');
  });

  it('opciones: mínimo/máximo y ids repetidos', () => {
    const c = contenidoValido();
    c.preguntas[0].opciones = [c.preguntas[0].opciones[0]];
    expect(msgs(c)).toMatch(/mínimo 2/);
    const d = contenidoValido();
    d.preguntas[0].opciones[1].id = 0;
    expect(msgs(d)).toMatch(/id repetido/);
    const e = contenidoValido();
    e.preguntas[0].opciones = [0, 1, 2, 3, 4].map((id) => ({ id, texto: 't', correcta: id === 0 }));
    expect(msgs(e)).toMatch(/máximo 4/);
  });

  it('ids de pregunta repetidos', () => {
    const c = contenidoValido();
    c.preguntas[1].id = 'q1';
    expect(msgs(c)).toMatch(/id repetido/);
  });
});
