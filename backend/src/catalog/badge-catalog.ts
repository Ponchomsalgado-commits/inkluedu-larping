/**
 * Catálogo de insignias. Solo positivas (documentacion.md 3.9): nada comparativo entre alumnos,
 * nada por velocidad de respuesta y ninguna exige fallar. «Superándote» solo se compara con uno mismo.
 *
 * Textos con plantilla (se rellenan en el servidor según el nivel del alumno):
 *  - `{n}` es el umbral: el del nivel ganado en `description`, el del siguiente nivel en `criteria`.
 *  - `{singular|plural}` elige según `n` (1 -> singular).
 * Las insignias de un solo nivel no llevan plantilla.
 */
export interface BadgeSeed {
  code: string;
  name: string;
  /** Lo que ve el alumno al ganarla. */
  description: string;
  /** Cómo se gana (frase corta y amable). */
  criteria: string;
  /** Umbral de cada nivel, ascendente. Un solo umbral = insignia sin niveles. */
  thresholds: number[];
}

/** Cantidad de minijuegos distintos (tipo + piel) que ofrece el catálogo de plantillas. */
export const TOTAL_MINIJUEGOS = 3;

const unica = (code: string, name: string, description: string, criteria: string): BadgeSeed => ({
  code, name, description, criteria, thresholds: [1],
});

export const SEED_BADGES: BadgeSeed[] = [
  unica('PRIMER_PASO', 'Primer paso', 'Completaste tu primera actividad. ¡Gran comienzo!', 'Completa tu primera actividad.'),
  unica('BIENVENIDO', 'Bienvenido al salón', 'Te uniste a tu primer salón.', 'Únete a un salón con el código de tu profe.'),
  unica('ESTRENO_MATERIAL', 'Hora de estudiar', 'Abriste tu primer material de estudio.', 'Abre el material de una actividad.'),
  unica('CARA_NUEVA', 'Cara nueva', 'Elegiste tu foto de perfil.', 'Elige tu foto de perfil.'),
  unica('CON_ESTILO', 'Con estilo', 'Le diste estilo a tu perfil con un banner.', 'Elige un banner para tu perfil.'),
  unica('VITRINA_LLENA', 'Vitrina llena', 'Tu vitrina tiene 3 insignias para presumir.', 'Pon 3 insignias en tu vitrina.'),
  unica('TODO_UN_PERSONAJE', 'Todo un personaje', 'Tu perfil está completo.', 'Elige foto, banner y al menos una insignia en tu vitrina.'),
  {
    code: 'APRENDIZ',
    name: 'Aprendiz constante',
    description: 'Has completado {n} {actividad|actividades}. Cada una cuenta.',
    criteria: 'Completa {n} {actividad|actividades} en total.',
    thresholds: [3, 10, 25, 50, 100],
  },
  {
    code: 'CONSTANCIA',
    name: 'Constancia',
    description: 'Entregaste {n} {actividad|actividades} el mismo día en que tu profe las publicó.',
    criteria: 'Entrega {n} {actividad|actividades} el mismo día en que tu profe las publica.',
    thresholds: [1, 5, 10, 20, 40],
  },
  {
    code: 'RACHA_SEMANAL',
    name: 'Racha semanal',
    description: 'Llevas {n} {semana|semanas} seguidas haciendo actividades. ¡Qué ritmo!',
    criteria: 'Haz actividades {n} {semana|semanas} seguidas.',
    thresholds: [2, 4, 8, 16, 32],
  },
  {
    code: 'EXPLORADOR',
    name: 'Explorador',
    description: 'Revisaste todo el material antes de jugar en {n} {actividad|actividades}.',
    criteria: 'Abre todo el material antes de jugar en {n} {actividad|actividades}.',
    thresholds: [1, 5, 15, 30],
  },
  {
    code: 'A_TIEMPO',
    name: 'Siempre a tiempo',
    description: 'Entregaste {n} {actividad|actividades} dentro de su fecha.',
    criteria: 'Entrega {n} {actividad|actividades} dentro de su fecha límite.',
    thresholds: [3, 10, 25, 50],
  },
  {
    code: 'MADRUGADOR',
    name: 'Con tiempo de sobra',
    description: 'Entregaste {n} {actividad|actividades} con un día o más de sobra.',
    criteria: 'Entrega {n} {actividad|actividades} con al menos un día de anticipación.',
    thresholds: [1, 5, 15, 30],
  },
  {
    code: 'SUPERACION',
    name: 'Superándote',
    description: 'Mejoraste tu porcentaje practicando en {n} {actividad|actividades}.',
    criteria: 'Practica y supera tu propio porcentaje en {n} {actividad|actividades}.',
    thresholds: [1, 5, 10, 20],
  },
  {
    code: 'LECTOR',
    name: 'Lector atento',
    description: 'Has abierto {n} {material|materiales} de estudio.',
    criteria: 'Abre {n} {material|materiales} de estudio.',
    thresholds: [5, 20, 50, 100],
  },
  {
    code: 'MARATON',
    name: 'Semana intensa',
    description: 'Entregaste {n} {actividad|actividades} en una sola semana.',
    criteria: 'Entrega {n} {actividad|actividades} en una misma semana.',
    thresholds: [2, 3, 5, 8],
  },
  {
    code: 'DIA_PRODUCTIVO',
    name: 'Día productivo',
    description: 'Hiciste {n} {actividad|actividades} en un solo día.',
    criteria: 'Haz {n} {actividad|actividades} en un mismo día.',
    thresholds: [2, 3, 5],
  },
  {
    code: 'VETERANO',
    name: 'Veterano',
    description: 'Llevas {n} {día|días} aprendiendo con Inkluedu.',
    criteria: 'Sigue aprendiendo hasta cumplir {n} {día|días} desde tu primera entrega.',
    thresholds: [7, 30, 90, 180, 365],
  },
  {
    code: 'DIAS_ACTIVOS',
    name: 'Días con actividad',
    description: 'Has entregado actividades en {n} {día|días} distintos.',
    criteria: 'Entrega actividades en {n} {día|días} distintos.',
    thresholds: [5, 15, 30, 60, 100],
  },
  {
    code: 'IMPECABLE',
    name: 'Sin atrasos',
    description: 'Llevas {n} {entrega|entregas} seguidas sin atrasos.',
    criteria: 'Haz {n} {entrega|entregas} seguidas sin atrasos.',
    thresholds: [3, 5, 10, 20, 40],
  },
  {
    code: 'ACIERTOS',
    name: 'Cazador de aciertos',
    description: 'Acumulas {n} respuestas correctas.',
    criteria: 'Acumula {n} {respuesta correcta|respuestas correctas}.',
    thresholds: [25, 100, 300, 750, 1500],
  },
  {
    code: 'RACHA_ACIERTOS',
    name: 'En racha',
    description: 'Acertaste {n} preguntas seguidas.',
    criteria: 'Acierta {n} preguntas seguidas en una actividad.',
    thresholds: [3, 5, 8, 12],
  },
  unica('PROBANDO_PERFECCION', 'Probando la perfección', '¡Tu primer 100 %! Así se siente la perfección.', 'Logra tu primer 100 % de aciertos en una actividad.'),
  {
    code: 'TODOS_LOS_JUEGOS',
    name: 'Todos los minijuegos',
    description: 'Probaste todos los minijuegos.',
    criteria: 'Juega los {n} minijuegos distintos.',
    thresholds: [TOTAL_MINIJUEGOS],
  },
  unica('MANANERO', 'Mañanero', 'Empezaste el día con una actividad.', 'Entrega una actividad antes de las 8:00 de la mañana.'),
  unica('FIN_DE_SEMANA', 'Fin de semana activo', 'Aprovechaste el fin de semana para aprender.', 'Entrega una actividad en sábado o domingo.'),
  unica('REGRESO', 'Regreso triunfal', '¡Qué bueno verte de vuelta!', 'Vuelve a entregar una actividad después de 14 días o más sin hacerlo.'),
  unica('MAS_VALE_TARDE', 'Más vale tarde que nunca', 'Terminaste una actividad aunque ya había pasado la fecha. ¡Eso cuenta!', 'Termina una actividad aunque ya esté atrasada.'),
  unica('EN_ASCENSO', 'En ascenso', 'Mejoraste tu porcentaje tres veces seguidas.', 'Mejora tu porcentaje en tres entregas seguidas.'),
  unica('RACHA_PERFECTA', 'Racha perfecta', 'Tres actividades seguidas sin una sola falla.', 'Logra 100 % en tres actividades seguidas.'),
  unica('AL_DIA_CAMBIOS', 'Al día con los cambios', 'Estás pendiente de las novedades de tu profe.', 'Entrega una actividad después de que tu profe la actualizó.'),
  unica('SALON_AL_CORRIENTE', 'Salón al corriente', 'No tienes pendientes en este salón.', 'Entrega todas las actividades de un salón (mínimo 3).'),
  unica('CONTRASENA_RENOVADA', 'Contraseña renovada', 'Cuidaste tu cuenta cambiando tu contraseña.', 'Cambia tu contraseña desde Cuenta.'),
  unica('CUENTA_SEGURA', 'Cuenta segura', 'Tu cuenta está protegida con un correo de recuperación.', 'Enlaza y confirma un correo de recuperación desde Cuenta.'),
  unica('FIESTAS', 'Aguinaldo de estudio', 'Estudiaste en vacaciones. ¡Felices fiestas!', 'Entrega una actividad entre el 20 de diciembre y el 6 de enero.'),
  {
    code: 'COLECCIONISTA',
    name: 'Coleccionista',
    description: 'Ya reuniste {n} {insignia|insignias}.',
    criteria: 'Reúne {n} {insignia|insignias} distintas.',
    thresholds: [3, 6, 10, 15, 25],
  },
];

export const POSITIVE_BADGE_CODES = SEED_BADGES.map((b) => b.code);

/** Rellena `{n}` y `{singular|plural}` de una plantilla. */
export function renderBadgeText(template: string, n: number): string {
  return template
    .replace(/\{([^{}|]+)\|([^{}|]+)\}/g, (_, uno: string, varios: string) => (n === 1 ? uno : varios))
    .replace(/\{n\}/g, String(n));
}
