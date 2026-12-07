import { HttpException } from '@nestjs/common';
import { calificar } from './scoring';

const preguntas = [1, 2, 3].map((n) => ({
  id: `q${n}`,
  opciones: [
    { id: 10, correcta: false },
    { id: 20, correcta: true },
    { id: 30, correcta: false },
  ],
}));
const status = (fn: () => unknown) => {
  try {
    fn();
  } catch (e) {
    return (e as HttpException).getStatus();
  }
  return 0;
};

describe('cálculo de puntaje (sección 3.6)', () => {
  it('califica por ID de opción, no por índice', () => {
    // opcionId 20 es la correcta aunque esté en el índice 1; el id 1 no existe
    const r = calificar(preguntas, [
      { preguntaId: 'q1', opcionId: 20 },
      { preguntaId: 'q2', opcionId: 10 },
      { preguntaId: 'q3', opcionId: 20 },
    ]);
    expect(r.score).toBe(2);
    expect(r.total).toBe(3);
    expect(r.detalle.map((d) => d.isCorrect)).toEqual([true, false, true]);
    expect(status(() => calificar(preguntas, [{ preguntaId: 'q1', opcionId: 1 }, { preguntaId: 'q2', opcionId: 20 }, { preguntaId: 'q3', opcionId: 20 }]))).toBe(400);
  });

  it('la misma pregunta repetida no infla el puntaje: 400', () => {
    const rep = [1, 2, 3].map(() => ({ preguntaId: 'q1', opcionId: 20 }));
    expect(status(() => calificar(preguntas, rep))).toBe(400);
  });

  it('respuestas faltantes o de más -> 400', () => {
    expect(status(() => calificar(preguntas, [{ preguntaId: 'q1', opcionId: 20 }]))).toBe(400);
    expect(status(() => calificar(preguntas, [...[1, 2, 3].map((n) => ({ preguntaId: `q${n}`, opcionId: 20 })), { preguntaId: 'q4', opcionId: 20 }]))).toBe(400);
  });

  it('pregunta desconocida -> 400', () => {
    expect(status(() => calificar(preguntas, [{ preguntaId: 'q1', opcionId: 20 }, { preguntaId: 'q2', opcionId: 20 }, { preguntaId: 'zz', opcionId: 20 }]))).toBe(400);
  });

  it('detalle sale en el orden del snapshot y conserva responseMs', () => {
    const r = calificar(preguntas, [
      { preguntaId: 'q3', opcionId: 20, responseMs: 500 },
      { preguntaId: 'q1', opcionId: 10 },
      { preguntaId: 'q2', opcionId: 20 },
    ]);
    expect(r.detalle.map((d) => d.questionId)).toEqual(['q1', 'q2', 'q3']);
    expect(r.detalle[2].responseMs).toBe(500);
    expect(r.detalle[0].responseMs).toBeNull();
  });

  it('puntaje máximo y mínimo', () => {
    const todas = (id: number) => [1, 2, 3].map((n) => ({ preguntaId: `q${n}`, opcionId: id }));
    expect(calificar(preguntas, todas(20)).score).toBe(3);
    expect(calificar(preguntas, todas(10)).score).toBe(0);
  });
});
