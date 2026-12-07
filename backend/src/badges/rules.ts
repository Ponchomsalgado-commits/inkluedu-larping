import { diaMexico, semanaMexico } from './time';

export interface AttemptFact {
  assignmentId: string;
  submittedAt: Date;
  assignmentCreatedAt: Date;
}

export interface RuleContext {
  /** Intento recién enviado. */
  current: AttemptFact;
  /** Todos los intentos del alumno (incluye el actual). */
  all: AttemptFact[];
  /** Material de la asignación actual y las claves que el alumno abrió antes de entregar. */
  mediaKeys: string[];
  viewedKeys: string[];
}

export interface RuleResult {
  earned: boolean;
  streakCount?: number;
}

export interface BadgeRule {
  code: string;
  /** Si es true y la badge ya existe, se actualiza streak_count; si no, se conserva la original. */
  updatesStreak: boolean;
  evaluate(ctx: RuleContext): RuleResult;
}

/**
 * Lista de reglas: una regla nueva se registra aquí y no toca el código de intentos.
 * Solo reglas POSITIVAS: ninguna depende de fallar, de comparar alumnos ni de la velocidad de respuesta.
 */
export const BADGE_RULES: BadgeRule[] = [
  {
    code: 'PRIMER_PASO',
    updatesStreak: false,
    evaluate: (ctx) => ({ earned: ctx.all.length >= 1, streakCount: 1 }),
  },
  {
    code: 'CONSTANCIA',
    updatesStreak: true,
    evaluate: (ctx) => {
      const mismoDia = (a: AttemptFact) => diaMexico(a.submittedAt) === diaMexico(a.assignmentCreatedAt);
      return { earned: mismoDia(ctx.current), streakCount: ctx.all.filter(mismoDia).length };
    },
  },
  {
    code: 'RACHA_SEMANAL',
    updatesStreak: true,
    evaluate: (ctx) => {
      const semanas = new Set(ctx.all.map((a) => semanaMexico(a.submittedAt)));
      let w = semanaMexico(ctx.current.submittedAt);
      let racha = 0;
      while (semanas.has(w)) {
        racha++;
        w--;
      }
      return { earned: racha >= 2, streakCount: racha };
    },
  },
  {
    code: 'EXPLORADOR',
    updatesStreak: false,
    evaluate: (ctx) => ({
      earned: ctx.mediaKeys.length > 0 && ctx.mediaKeys.every((k) => ctx.viewedKeys.includes(k)),
      streakCount: 1,
    }),
  },
];
