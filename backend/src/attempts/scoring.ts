import { badRequest } from '../common/app-exception';

export interface Pregunta {
  id: string;
  opciones: { id: number; correcta?: boolean }[];
}
export interface RespuestaIn {
  preguntaId: string;
  opcionId: number;
  responseMs?: number;
}
export interface DetalleCalificado {
  questionId: string;
  optionId: number;
  isCorrect: boolean;
  responseMs: number | null;
}

/**
 * Califica (sección 3.6): cada pregunta exactamente una vez y todas respondidas;
 * se valida por id de opción (nunca por índice). El detalle sale en el orden del snapshot.
 */
export function calificar(preguntas: Pregunta[], respuestas: RespuestaIn[]) {
  const ids = respuestas.map((r) => r.preguntaId);
  if (new Set(ids).size !== ids.length || ids.length !== preguntas.length) {
    throw badRequest('Respuestas incompletas o repetidas', [{ field: '/respuestas', message: 'Cada pregunta debe responderse exactamente una vez' }]);
  }
  const porId = new Map(respuestas.map((r) => [r.preguntaId, r]));
  const detalle: DetalleCalificado[] = [];
  respuestas.forEach((r, i) => {
    if (!preguntas.some((p) => p.id === r.preguntaId)) {
      throw badRequest('Pregunta desconocida', [{ field: `/respuestas/${i}/preguntaId`, message: 'Pregunta desconocida' }]);
    }
  });
  for (const q of preguntas) {
    const r = porId.get(q.id)!;
    const opcion = q.opciones.find((o) => o.id === r.opcionId);
    if (!opcion) {
      const i = respuestas.indexOf(r);
      throw badRequest('Opción desconocida', [{ field: `/respuestas/${i}/opcionId`, message: 'Opción desconocida' }]);
    }
    detalle.push({ questionId: q.id, optionId: opcion.id, isCorrect: opcion.correcta === true, responseMs: r.responseMs ?? null });
  }
  return { score: detalle.filter((d) => d.isCorrect).length, total: preguntas.length, detalle };
}
