export const schema35 = {
  type: 'object',
  properties: {
    preguntas: {
      type: 'array', minItems: 3, maxItems: 10,
      items: { type: 'object', properties: {
        pregunta: { type: 'string', maxLength: 200 },
        opciones: { type: 'array', minItems: 2, maxItems: 4, items: { properties: { texto: { type: 'string', maxLength: 80 } } } },
      } },
    },
  },
};
export const contenidoValido = () => ({
  preguntas: [1, 2, 3].map((n) => ({
    id: `q${n}`, pregunta: `P${n}`,
    opciones: [
      { id: 0, texto: 'a', correcta: true },
      { id: 1, texto: 'b', correcta: false },
    ],
  })),
});
