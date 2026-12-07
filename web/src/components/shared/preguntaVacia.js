export const TEXTO_ID = /^q(\d+)$/;

/** Mayor número usado en ids `qN` (0 si no hay). */
export const maxIdPregunta = (preguntas = []) =>
  preguntas.reduce((m, p) => {
    const n = Number(TEXTO_ID.exec(p?.id || '')?.[1]);
    return Number.isFinite(n) ? Math.max(m, n) : m;
  }, 0);

export const maxIdOpcion = (opciones = []) => opciones.reduce((m, o) => (Number.isInteger(o?.id) ? Math.max(m, o.id) : m), -1);

/**
 * Pregunta nueva con `numeroId` (→ `q<numeroId>`), `numOpciones` opciones con ids 0..n-1
 * y exactamente una correcta (la primera).
 */
export function crearPreguntaVacia(numeroId, numOpciones = 2) {
  return {
    id: `q${numeroId}`,
    pregunta: '',
    opciones: Array.from({ length: numOpciones }, (_, i) => ({ id: i, texto: '', correcta: i === 0 })),
  };
}

export const contenidoVacio = (minPreguntas = 3, minOpciones = 2) => ({
  preguntas: Array.from({ length: minPreguntas }, (_, i) => crearPreguntaVacia(i + 1, minOpciones)),
});
