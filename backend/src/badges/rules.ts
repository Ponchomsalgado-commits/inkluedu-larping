import { TOTAL_MINIJUEGOS } from '../catalog/badge-catalog';
import { diaMexico, diaSemanaMexico, horaMexico, mesDiaMexico, semanaMexico } from './time';

/** Una entrega del alumno con lo que las reglas necesitan saber de su asignación. */
export interface AttemptFact {
  assignmentId: string;
  classroomId: string;
  submittedAt: Date;
  assignmentCreatedAt: Date;
  dueDate: Date | null;
  /** Última vez que el profesor editó lo publicado. */
  editedAt: Date | null;
  late: boolean;
  score: number;
  total: number;
  templateType: string | null;
  templateSkin: string | null;
  mediaKeys: string[];
}

export interface ViewFact {
  assignmentId: string;
  mediaKey: string;
  viewedAt: Date;
}

/**
 * Todo el historial del alumno. Las reglas son funciones puras de este contexto: evaluar dos veces
 * da lo mismo (idempotente) y no importa qué evento disparó la evaluación.
 */
export interface RuleContext {
  /** Entregas del alumno, de la más antigua a la más reciente. */
  all: AttemptFact[];
  views: ViewFact[];
  /** Respuestas correctas acumuladas y mejor racha de aciertos seguidos dentro de una actividad. */
  correctTotal: number;
  mejorRachaAciertos: number;
  /** Mejor resultado en modo práctica por actividad. */
  practice: { assignmentId: string; score: number; total: number }[];
  /** Salones a los que pertenece. */
  classroomsJoined: number;
  /** Por salón al que pertenece: cuántas actividades con minijuego tiene. */
  salones: { classroomId: string; actividades: number }[];
  user: { avatarId: string | null; bannerId: string | null; showcase: string[]; passwordChangedAt: Date | null; recoveryEmailVerifiedAt: Date | null };
  /** Insignias distintas ya ganadas, sin contar a COLECCIONISTA (solo la usa esa regla). */
  earnedOthers: number;
}

export interface BadgeRule {
  code: string;
  /** Umbral de cada nivel (igual al del catálogo; hay una prueba que lo verifica). */
  thresholds: number[];
  /** Se evalúa al final, cuando ya se conocen las demás insignias ganadas. */
  meta?: boolean;
  /** Contador actual del alumno. El nivel es cuántos umbrales alcanza. Debe ser >= 0. */
  value(ctx: RuleContext): number;
}

/** Nivel alcanzado (0 = todavía no la gana) para un valor y sus umbrales. */
export function nivelPara(thresholds: number[], value: number): number {
  return thresholds.filter((t) => value >= t).length;
}

const DIA_MS = 86_400_000;
const pct = (a: { score: number; total: number }) => (a.total > 0 ? a.score / a.total : 0);
const cuenta = <T>(xs: T[], f: (x: T) => boolean) => xs.filter(f).length;
const si = (b: boolean) => (b ? 1 : 0);
const ultimo = <T>(xs: T[]): T | undefined => xs[xs.length - 1];

/** Mayor cantidad de entregas que caen en un mismo grupo (día, semana...). */
function maxPorGrupo(all: AttemptFact[], clave: (a: AttemptFact) => number): number {
  const m = new Map<number, number>();
  for (const a of all) m.set(clave(a), (m.get(clave(a)) ?? 0) + 1);
  return Math.max(0, ...m.values());
}

/** ¿Existe una ventana de `n` entregas seguidas que cumpla `ok`? */
function ventana(all: AttemptFact[], n: number, ok: (w: AttemptFact[]) => boolean): boolean {
  for (let i = 0; i + n <= all.length; i++) if (ok(all.slice(i, i + n))) return true;
  return false;
}

/** Entregas seguidas (hacia atrás desde la última) que cumplen `ok`. */
function rachaFinal(all: AttemptFact[], ok: (a: AttemptFact) => boolean): number {
  let n = 0;
  for (let i = all.length - 1; i >= 0 && ok(all[i]); i--) n++;
  return n;
}

const mismoDia = (a: AttemptFact) => diaMexico(a.submittedAt) === diaMexico(a.assignmentCreatedAt);

function exploradas(ctx: RuleContext): number {
  // Índice de vistas por actividad y archivo para no recorrer todas las vistas por cada entrega.
  const vistas = new Map<string, Date>();
  for (const v of ctx.views) {
    const k = `${v.assignmentId}\u0000${v.mediaKey}`;
    const previa = vistas.get(k);
    if (!previa || v.viewedAt < previa) vistas.set(k, v.viewedAt);
  }
  return cuenta(ctx.all, (a) => {
    if (a.mediaKeys.length === 0) return false;
    return a.mediaKeys.every((k) => {
      const vista = vistas.get(`${a.assignmentId}\u0000${k}`);
      return vista != null && vista <= a.submittedAt;
    });
  });
}

/**
 * Lista de reglas: una regla nueva se registra aquí y no toca el código de intentos.
 * Solo reglas POSITIVAS: ninguna depende de fallar, de comparar alumnos ni de la velocidad de respuesta.
 */
export const BADGE_RULES: BadgeRule[] = [
  // --- Se ganan una sola vez ---
  { code: 'PRIMER_PASO', thresholds: [1], value: (c) => si(c.all.length >= 1) },
  { code: 'BIENVENIDO', thresholds: [1], value: (c) => si(c.classroomsJoined >= 1) },
  { code: 'ESTRENO_MATERIAL', thresholds: [1], value: (c) => si(c.views.length >= 1) },
  { code: 'CARA_NUEVA', thresholds: [1], value: (c) => si(c.user.avatarId != null) },
  { code: 'CON_ESTILO', thresholds: [1], value: (c) => si(c.user.bannerId != null) },
  { code: 'VITRINA_LLENA', thresholds: [1], value: (c) => si(c.user.showcase.length >= 3) },
  {
    code: 'TODO_UN_PERSONAJE',
    thresholds: [1],
    value: (c) => si(c.user.avatarId != null && c.user.bannerId != null && c.user.showcase.length >= 1),
  },
  { code: 'PROBANDO_PERFECCION', thresholds: [1], value: (c) => si(c.all.some((a) => a.total > 0 && a.score === a.total)) },
  {
    code: 'TODOS_LOS_JUEGOS',
    thresholds: [TOTAL_MINIJUEGOS],
    value: (c) => new Set(c.all.filter((a) => a.templateType && a.templateSkin).map((a) => `${a.templateType}|${a.templateSkin}`)).size,
  },
  { code: 'MANANERO', thresholds: [1], value: (c) => si(c.all.some((a) => horaMexico(a.submittedAt) < 8)) },
  {
    code: 'FIN_DE_SEMANA',
    thresholds: [1],
    value: (c) => si(c.all.some((a) => [0, 6].includes(diaSemanaMexico(a.submittedAt)))),
  },
  {
    code: 'REGRESO',
    thresholds: [1],
    value: (c) => si(c.all.some((a, i) => i > 0 && diaMexico(a.submittedAt) - diaMexico(c.all[i - 1].submittedAt) >= 14)),
  },
  { code: 'MAS_VALE_TARDE', thresholds: [1], value: (c) => si(c.all.some((a) => a.late)) },
  {
    // Cuatro entregas seguidas, cada una con mejor porcentaje que la anterior = mejoró tres veces.
    code: 'EN_ASCENSO',
    thresholds: [1],
    value: (c) => si(ventana(c.all, 4, (w) => pct(w[0]) < pct(w[1]) && pct(w[1]) < pct(w[2]) && pct(w[2]) < pct(w[3]))),
  },
  {
    code: 'RACHA_PERFECTA',
    thresholds: [1],
    value: (c) => si(ventana(c.all, 3, (w) => w.every((a) => a.total > 0 && a.score === a.total))),
  },
  {
    code: 'AL_DIA_CAMBIOS',
    thresholds: [1],
    value: (c) => si(c.all.some((a) => a.editedAt != null && a.submittedAt > a.editedAt)),
  },
  {
    code: 'SALON_AL_CORRIENTE',
    thresholds: [1],
    value: (c) =>
      si(c.salones.some((s) => s.actividades >= 3 && cuenta(c.all, (a) => a.classroomId === s.classroomId) >= s.actividades)),
  },
  { code: 'CONTRASENA_RENOVADA', thresholds: [1], value: (c) => si(c.user.passwordChangedAt != null) },
  { code: 'CUENTA_SEGURA', thresholds: [1], value: (c) => si(c.user.recoveryEmailVerifiedAt != null) },
  {
    code: 'FIESTAS',
    thresholds: [1],
    value: (c) =>
      si(
        c.all.some((a) => {
          const { mes, dia } = mesDiaMexico(a.submittedAt);
          return (mes === 12 && dia >= 20) || (mes === 1 && dia <= 6);
        }),
      ),
  },

  // --- Con niveles ---
  { code: 'APRENDIZ', thresholds: [3, 10, 25, 50, 100], value: (c) => c.all.length },
  { code: 'CONSTANCIA', thresholds: [1, 5, 10, 20, 40], value: (c) => cuenta(c.all, mismoDia) },
  {
    code: 'RACHA_SEMANAL',
    thresholds: [2, 4, 8, 16, 32],
    value: (c) => {
      const ult = ultimo(c.all);
      if (!ult) return 0;
      const semanas = new Set(c.all.map((a) => semanaMexico(a.submittedAt)));
      let w = semanaMexico(ult.submittedAt);
      let racha = 0;
      while (semanas.has(w)) {
        racha++;
        w--;
      }
      return racha;
    },
  },
  { code: 'EXPLORADOR', thresholds: [1, 5, 15, 30], value: exploradas },
  { code: 'A_TIEMPO', thresholds: [3, 10, 25, 50], value: (c) => cuenta(c.all, (a) => a.dueDate != null && !a.late) },
  {
    code: 'MADRUGADOR',
    thresholds: [1, 5, 15, 30],
    value: (c) => cuenta(c.all, (a) => a.dueDate != null && a.dueDate.getTime() - a.submittedAt.getTime() >= DIA_MS),
  },
  {
    // Solo contra uno mismo: la práctica (que no cuenta para nota) supera su propia entrega real.
    code: 'SUPERACION',
    thresholds: [1, 5, 10, 20],
    value: (c) =>
      cuenta(c.practice, (p) => {
        const real = c.all.find((a) => a.assignmentId === p.assignmentId);
        return real != null && pct(p) > pct(real);
      }),
  },
  { code: 'LECTOR', thresholds: [5, 20, 50, 100], value: (c) => new Set(c.views.map((v) => `${v.assignmentId}:${v.mediaKey}`)).size },
  { code: 'MARATON', thresholds: [2, 3, 5, 8], value: (c) => maxPorGrupo(c.all, (a) => semanaMexico(a.submittedAt)) },
  { code: 'DIA_PRODUCTIVO', thresholds: [2, 3, 5], value: (c) => maxPorGrupo(c.all, (a) => diaMexico(a.submittedAt)) },
  {
    code: 'VETERANO',
    thresholds: [7, 30, 90, 180, 365],
    value: (c) => (c.all.length ? diaMexico(c.all[c.all.length - 1].submittedAt) - diaMexico(c.all[0].submittedAt) : 0),
  },
  { code: 'DIAS_ACTIVOS', thresholds: [5, 15, 30, 60, 100], value: (c) => new Set(c.all.map((a) => diaMexico(a.submittedAt))).size },
  { code: 'IMPECABLE', thresholds: [3, 5, 10, 20, 40], value: (c) => rachaFinal(c.all, (a) => !a.late) },
  { code: 'ACIERTOS', thresholds: [25, 100, 300, 750, 1500], value: (c) => c.correctTotal },
  { code: 'RACHA_ACIERTOS', thresholds: [3, 5, 8, 12], value: (c) => c.mejorRachaAciertos },
  { code: 'COLECCIONISTA', thresholds: [3, 6, 10, 15, 25], meta: true, value: (c) => c.earnedOthers },
];

/** Mayor racha de aciertos seguidos dentro de cada actividad (`q1`, `q2`... se ordenan por su número). */
export function mejorRachaDeAciertos(respuestas: { attemptId: string; questionId: string; isCorrect: boolean }[]): number {
  const porIntento = new Map<string, { n: number; ok: boolean }[]>();
  for (const r of respuestas) {
    const lista = porIntento.get(r.attemptId) ?? [];
    lista.push({ n: Number(r.questionId.replace(/\D/g, '')) || 0, ok: r.isCorrect });
    porIntento.set(r.attemptId, lista);
  }
  let mejor = 0;
  for (const lista of porIntento.values()) {
    lista.sort((a, b) => a.n - b.n);
    let racha = 0;
    for (const r of lista) {
      racha = r.ok ? racha + 1 : 0;
      mejor = Math.max(mejor, racha);
    }
  }
  return mejor;
}
