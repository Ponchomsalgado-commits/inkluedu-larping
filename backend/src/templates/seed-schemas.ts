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

/** Solo insignias positivas, nunca comparativas (documentacion.md 3.9). */
export const SEED_BADGES = [
  {
    code: 'PRIMER_PASO',
    name: 'Primer paso',
    description: 'Completaste tu primera actividad. ¡Gran comienzo!',
    criteria: 'Entregar la primera actividad.',
  },
  {
    code: 'CONSTANCIA',
    name: 'Constancia',
    description: 'Entregaste una actividad el mismo día en que se publicó.',
    criteria: 'Entregar una actividad el mismo día de su publicación (zona horaria America/Mexico_City).',
  },
  {
    code: 'RACHA_SEMANAL',
    name: 'Racha semanal',
    description: 'Hiciste actividades en semanas seguidas. ¡Sigue así!',
    criteria: 'Entregar actividades en al menos dos semanas consecutivas (America/Mexico_City).',
  },
  {
    code: 'EXPLORADOR',
    name: 'Explorador',
    description: 'Revisaste todo el material antes de resolver el minijuego.',
    criteria: 'Abrir todo el material de la asignación antes de entregar el minijuego.',
  },
];
export const POSITIVE_BADGE_CODES = SEED_BADGES.map((b) => b.code);
