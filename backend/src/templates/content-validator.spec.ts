import { HttpException } from '@nestjs/common';
import { validarContenido } from './content-validator';
import { SCHEMA_PREGUNTAS } from './seed-schemas';

const contenido = (n = 3) => ({
  preguntas: Array.from({ length: n }, (_, i) => ({
    id: `q${i + 1}`,
    pregunta: `P${i + 1}`,
    opciones: [0, 1, 2].map((id) => ({ id, texto: `O${id}`, correcta: id === 1 })),
  })),
});
const errores = (c: unknown) => {
  try {
    validarContenido(SCHEMA_PREGUNTAS, c);
  } catch (e) {
    return ((e as HttpException).getResponse() as any).errors as { field: string; message: string }[];
  }
  return null;
};

describe('validación de contenido (Ajv2019 + dominio)', () => {
  it('acepta contenido válido (3 a 10 preguntas)', () => {
    expect(errores(contenido(3))).toBeNull();
    expect(errores(contenido(10))).toBeNull();
  });

  it('rechaza menos de 3 y más de 10 preguntas', () => {
    expect(errores(contenido(2))![0].field).toBe('/preguntas');
    expect(errores(contenido(11))![0].field).toBe('/preguntas');
  });

  it('dos correctas -> error en el campo opciones de esa pregunta (minContains/maxContains requieren Ajv2019)', () => {
    const c = contenido();
    c.preguntas[2].opciones[0].correcta = true;
    const e = errores(c)!;
    expect(e).toEqual([expect.objectContaining({ field: '/preguntas/2/opciones' })]);
  });

  it('ninguna correcta -> error', () => {
    const c = contenido();
    c.preguntas[0].opciones.forEach((o) => (o.correcta = false));
    expect(errores(c)![0].field).toBe('/preguntas/0/opciones');
  });

  it('ids de pregunta repetidos y opciones repetidas (reglas de dominio)', () => {
    const c = contenido();
    c.preguntas[1].id = 'q1';
    expect(errores(c)).toEqual([{ field: '/preguntas/1/id', message: 'Hay preguntas con el mismo id' }]);
    const d = contenido();
    d.preguntas[0].opciones[2].id = 0;
    expect(errores(d)![0].field).toBe('/preguntas/0/opciones/2/id');
  });

  it('id de pregunta con formato inválido, texto largo, propiedades extra, opción sin id', () => {
    const a = contenido();
    a.preguntas[0].id = 'pregunta1';
    expect(errores(a)![0].field).toBe('/preguntas/0/id');
    const b = contenido();
    b.preguntas[0].opciones[0].texto = 'x'.repeat(81);
    expect(errores(b)![0].field).toBe('/preguntas/0/opciones/0/texto');
    const c: any = contenido();
    c.extra = 1;
    expect(errores(c)![0].field).toBe('/extra');
    const d: any = contenido();
    delete d.preguntas[0].opciones[0].id;
    expect(errores(d)![0].field).toBe('/preguntas/0/opciones/0/id');
  });

  it('el error es 400 con code VALIDATION_ERROR', () => {
    try {
      validarContenido(SCHEMA_PREGUNTAS, {});
      fail('debió lanzar');
    } catch (e) {
      expect((e as HttpException).getStatus()).toBe(400);
      expect(((e as HttpException).getResponse() as any).code).toBe('VALIDATION_ERROR');
    }
  });

  it('cachea el validador compilado por clave', () => {
    expect(() => validarContenido(SCHEMA_PREGUNTAS, contenido(), 'tpl-1')).not.toThrow();
    // segunda llamada con la misma clave reutiliza el validador (aunque se pase otro schema, prevalece el cacheado)
    expect(() => validarContenido({ type: 'string' }, contenido(), 'tpl-1')).not.toThrow();
  });
});
