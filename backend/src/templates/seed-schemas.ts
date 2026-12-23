/** Schema 3.5 de la documentación: 3–10 preguntas, 2–4 opciones, una sola correcta. */
export const SCHEMA_PREGUNTAS = {
  $schema: 'https://json-schema.org/draft/2019-09/schema',
  type: 'object',
  additionalProperties: false,
  required: ['preguntas'],
  properties: {
    preguntas: {
      type: 'array',
      minItems: 3,
      maxItems: 10,
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['id', 'pregunta', 'opciones'],
        properties: {
          id: { type: 'string', pattern: '^q[0-9]+$' },
          pregunta: { type: 'string', minLength: 1, maxLength: 200 },
          opciones: {
            type: 'array',
            minItems: 2,
            maxItems: 4,
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['id', 'texto', 'correcta'],
              properties: {
                id: { type: 'integer', minimum: 0 },
                texto: { type: 'string', minLength: 1, maxLength: 80 },
                correcta: { type: 'boolean' },
              },
            },
            contains: { properties: { correcta: { const: true } } },
            minContains: 1,
            maxContains: 1,
          },
        },
      },
    },
  },
} as const;

export const SEED_TEMPLATES = [
  { type: 'seleccionar_objetivo', skin: 'rana_nenufar', displayName: 'Seleccionar objetivo · Rana y nenúfar', minAppVersion: '1.0.0' },
  { type: 'seleccionar_objetivo', skin: 'mariposa_flor', displayName: 'Seleccionar objetivo · Mariposa y flor', minAppVersion: '1.0.0' },
  { type: 'opcion_multiple', skin: 'rana_nenufar', displayName: 'Opción múltiple · Rana y nenúfar', minAppVersion: '1.0.0' },
];

export { POSITIVE_BADGE_CODES, SEED_BADGES } from '../catalog/badge-catalog';
