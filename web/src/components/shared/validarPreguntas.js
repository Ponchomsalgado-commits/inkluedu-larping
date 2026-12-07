export const LIMITES_POR_DEFECTO = Object.freeze({
  minPreguntas: 3,
  maxPreguntas: 10,
  minOpciones: 2,
  maxOpciones: 4,
  maxPregunta: 200,
  maxTexto: 80,
});

/** Lee los límites del `schemaJson` de la plantilla (con valores por defecto). */
export function limitesDeSchema(schema) {
  const preg = schema?.properties?.preguntas;
  const item = preg?.items?.properties;
  const ops = item?.opciones;
  const txt = ops?.items?.properties?.texto;
  return {
    minPreguntas: preg?.minItems ?? LIMITES_POR_DEFECTO.minPreguntas,
    maxPreguntas: preg?.maxItems ?? LIMITES_POR_DEFECTO.maxPreguntas,
    minOpciones: ops?.minItems ?? LIMITES_POR_DEFECTO.minOpciones,
    maxOpciones: ops?.maxItems ?? LIMITES_POR_DEFECTO.maxOpciones,
    maxPregunta: item?.pregunta?.maxLength ?? LIMITES_POR_DEFECTO.maxPregunta,
    maxTexto: txt?.maxLength ?? LIMITES_POR_DEFECTO.maxTexto,
  };
}

/**
 * Validación rápida en el cliente (el backend siempre revalida).
 * @returns {{field:string, message:string}[]} lista vacía si es válido
 */
export function validarPreguntas(contenido, limites = LIMITES_POR_DEFECTO) {
  const L = { ...LIMITES_POR_DEFECTO, ...limites };
  const errores = [];
  const preguntas = contenido?.preguntas;
  if (!Array.isArray(preguntas)) return [{ field: '/preguntas', message: 'Faltan las preguntas.' }];

  if (preguntas.length < L.minPreguntas) errores.push({ field: '/preguntas', message: `Agrega al menos ${L.minPreguntas} preguntas.` });
  if (preguntas.length > L.maxPreguntas) errores.push({ field: '/preguntas', message: `Máximo ${L.maxPreguntas} preguntas.` });

  const idsP = new Set();
  preguntas.forEach((p, i) => {
    const base = `/preguntas/${i}`;
    const n = i + 1;
    if (idsP.has(p.id)) errores.push({ field: `${base}/id`, message: `Pregunta ${n}: id repetido.` });
    idsP.add(p.id);
    const texto = (p.pregunta || '').trim();
    if (!texto) errores.push({ field: `${base}/pregunta`, message: `Pregunta ${n}: escribe el enunciado.` });
    else if (texto.length > L.maxPregunta) errores.push({ field: `${base}/pregunta`, message: `Pregunta ${n}: máximo ${L.maxPregunta} caracteres.` });

    const ops = Array.isArray(p.opciones) ? p.opciones : [];
    if (ops.length < L.minOpciones) errores.push({ field: `${base}/opciones`, message: `Pregunta ${n}: mínimo ${L.minOpciones} opciones.` });
    if (ops.length > L.maxOpciones) errores.push({ field: `${base}/opciones`, message: `Pregunta ${n}: máximo ${L.maxOpciones} opciones.` });

    const idsO = new Set();
    ops.forEach((o, j) => {
      if (!Number.isInteger(o.id) || o.id < 0) errores.push({ field: `${base}/opciones/${j}/id`, message: `Pregunta ${n}, opción ${j + 1}: id inválido.` });
      else if (idsO.has(o.id)) errores.push({ field: `${base}/opciones/${j}/id`, message: `Pregunta ${n}: opciones con id repetido.` });
      idsO.add(o.id);
      const t = (o.texto || '').trim();
      if (!t) errores.push({ field: `${base}/opciones/${j}/texto`, message: `Pregunta ${n}, opción ${j + 1}: escribe el texto.` });
      else if (t.length > L.maxTexto) errores.push({ field: `${base}/opciones/${j}/texto`, message: `Pregunta ${n}, opción ${j + 1}: máximo ${L.maxTexto} caracteres.` });
    });

    const correctas = ops.filter((o) => o.correcta === true).length;
    if (correctas !== 1) errores.push({ field: `${base}/opciones`, message: `Pregunta ${n}: marca exactamente una opción correcta.` });
  });
  return errores;
}
