import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { Prisma } from '@prisma/client';
import { ATTEMPT_SUBMITTED } from '../attempts/attempts.service';
import { renderBadgeText } from '../catalog/badge-catalog';
import { PrismaService } from '../prisma/prisma.service';
import { POSITIVE_BADGE_CODES } from '../templates/seed-schemas';
import { BADGES_EVALUATE, BadgesEvaluateEvent } from './events';
import { BADGE_RULES, BadgeRule, mejorRachaDeAciertos, nivelPara, RuleContext } from './rules';

@Injectable()
export class BadgesService {
  private readonly logger = new Logger('Badges');
  /** Reglas inyectables para pruebas; por defecto, la lista oficial. */
  rules: BadgeRule[] = BADGE_RULES;
  private readonly pending = new Set<Promise<void>>();

  constructor(private readonly prisma: PrismaService) {}

  /** Asíncrono: nunca retrasa ni afecta la respuesta al alumno. */
  @OnEvent(ATTEMPT_SUBMITTED, { async: true })
  async alEnviarIntento(e: { studentId: string; assignmentId?: string }) {
    await this.encolar(e.studentId);
  }

  @OnEvent(BADGES_EVALUATE, { async: true })
  async alCambiarAlgo(e: BadgesEvaluateEvent) {
    await this.encolar(e.studentId);
  }

  /**
   * Evaluaciones de un mismo alumno: de una en una y, si llegan varias mientras una corre, se
   * funden en una sola que va después (el historial se lee completo, así que una basta). Evita
   * carreras dentro del proceso; entre procesos, el nivel solo sube gracias a GREATEST en el upsert.
   */
  private readonly corriendo = new Map<string, Promise<void>>();
  private readonly esperando = new Map<string, Promise<void>>();

  private encolar(studentId: string): Promise<void> {
    const enEspera = this.esperando.get(studentId);
    if (enEspera) return enEspera;
    const actual = this.corriendo.get(studentId);
    const correr = async () => {
      this.esperando.delete(studentId);
      try {
        await this.evaluarReglas(studentId);
      } catch (err) {
        this.logger.error(`Falló la evaluación de badges: ${(err as Error).message}`);
      }
    };
    const job: Promise<void> = (actual ? actual.then(correr) : correr()).finally(() => {
      if (this.corriendo.get(studentId) === job) this.corriendo.delete(studentId);
      this.pending.delete(job);
    });
    if (actual) this.esperando.set(studentId, job);
    this.corriendo.set(studentId, job);
    this.pending.add(job);
    return job;
  }

  /** Espera a que terminen las evaluaciones en curso (útil en pruebas y en el apagado). */
  async whenIdle() {
    while (this.pending.size) await Promise.all([...this.pending]);
  }

  /** Reúne el historial del alumno que necesitan las reglas (una sola pasada por tabla). */
  private async armarContexto(studentId: string): Promise<RuleContext | null> {
    const user = await this.prisma.user.findUnique({
      where: { id: studentId },
      select: { role: true, avatarId: true, bannerId: true, showcase: true, passwordChangedAt: true, recoveryEmailVerifiedAt: true },
    });
    if (!user || user.role !== 'ESTUDIANTE') return null;
    const [attempts, views, practice, memberships, answers] = await Promise.all([
      this.prisma.attempt.findMany({
        where: { studentId },
        include: {
          assignment: {
            select: { classroomId: true, createdAt: true, dueDate: true, editedAt: true, templateType: true, templateSkin: true, mediaKeys: true },
          },
        },
        orderBy: { submittedAt: 'asc' },
      }),
      this.prisma.assignmentMaterialView.findMany({ where: { studentId }, select: { assignmentId: true, mediaKey: true, viewedAt: true } }),
      this.prisma.practiceResult.findMany({ where: { studentId }, select: { assignmentId: true, score: true, total: true } }),
      this.prisma.classroomMember.findMany({ where: { studentId }, select: { classroomId: true } }),
      this.prisma.attemptAnswer.findMany({ where: { attempt: { studentId } }, select: { attemptId: true, questionId: true, isCorrect: true } }),
    ]);
    const actividades = memberships.length
      ? await this.prisma.assignment.groupBy({
          by: ['classroomId'],
          where: { classroomId: { in: memberships.map((m) => m.classroomId) }, templateType: { not: null } },
          _count: { _all: true },
        })
      : [];
    return {
      all: attempts.map((a) => ({
        assignmentId: a.assignmentId,
        classroomId: a.assignment.classroomId,
        submittedAt: a.submittedAt,
        assignmentCreatedAt: a.assignment.createdAt,
        dueDate: a.assignment.dueDate,
        editedAt: a.assignment.editedAt,
        late: a.late,
        score: a.score,
        total: a.total,
        templateType: a.assignment.templateType,
        templateSkin: a.assignment.templateSkin,
        mediaKeys: a.assignment.mediaKeys,
      })),
      views,
      correctTotal: answers.filter((r) => r.isCorrect).length,
      mejorRachaAciertos: mejorRachaDeAciertos(answers),
      practice,
      classroomsJoined: memberships.length,
      salones: actividades.map((g) => ({ classroomId: g.classroomId, actividades: g._count._all })),
      user: { avatarId: user.avatarId, bannerId: user.bannerId, showcase: user.showcase, passwordChangedAt: user.passwordChangedAt, recoveryEmailVerifiedAt: user.recoveryEmailVerifiedAt },
      earnedOthers: 0,
    };
  }

  /**
   * Evalúa todas las reglas contra el historial del alumno y guarda lo que cambió. El nivel nunca
   * baja. Es idempotente: reevaluar sin cambios no escribe nada.
   */
  async evaluarReglas(studentId: string) {
    const ctx = await this.armarContexto(studentId);
    if (!ctx) return;
    const [catalog, existentes] = await Promise.all([
      this.prisma.badge.findMany({ select: { id: true, code: true } }),
      this.prisma.studentBadge.findMany({ where: { studentId }, select: { level: true, streakCount: true, badge: { select: { code: true } } } }),
    ]);
    const previo = new Map(existentes.map((r) => [r.badge.code, r]));
    const ganadas = new Set(existentes.map((r) => r.badge.code));
    const evaluar = async (rule: BadgeRule) => {
      const badge = catalog.find((b) => b.code === rule.code);
      if (!badge) return;
      let value: number;
      try {
        value = rule.value(ctx);
      } catch (err) {
        // Una regla rota no impide evaluar las demás.
        this.logger.error(`Regla ${rule.code}: ${(err as Error).message}`);
        return;
      }
      const level = nivelPara(rule.thresholds, value);
      if (level < 1) return;
      ganadas.add(rule.code);
      const antes = previo.get(rule.code);
      if (antes && antes.level >= level && antes.streakCount === value) return;
      await this.prisma.$executeRaw(Prisma.sql`
        INSERT INTO student_badges (student_id, badge_id, streak_count, level)
        VALUES (${studentId}::uuid, ${badge.id}::uuid, ${value}, ${level})
        ON CONFLICT (student_id, badge_id) DO UPDATE
          SET streak_count = EXCLUDED.streak_count, level = GREATEST(student_badges.level, EXCLUDED.level)`);
    };
    for (const rule of this.rules.filter((r) => !r.meta)) await evaluar(rule);
    ctx.earnedOthers = [...ganadas].filter((c) => !this.rules.some((r) => r.meta && r.code === c)).length;
    for (const rule of this.rules.filter((r) => r.meta)) await evaluar(rule);
  }

  async myBadges(studentId: string) {
    const rows = await this.prisma.studentBadge.findMany({
      where: { studentId },
      include: { badge: true },
      orderBy: { awardedAt: 'asc' },
    });
    return rows.map((r) => {
      const level = Math.min(r.level, r.badge.thresholds.length);
      return {
        code: r.badge.code,
        name: r.badge.name,
        description: renderBadgeText(r.badge.description, r.badge.thresholds[level - 1] ?? 1),
        awardedAt: r.awardedAt.toISOString(),
        streakCount: r.streakCount,
        level,
        maxLevel: r.badge.thresholds.length,
      };
    });
  }

  /** Todo el catálogo (ganadas o no), en el orden oficial; una sola pasada por cada tabla. */
  async allBadges(studentId: string) {
    const [catalog, mine] = await Promise.all([
      this.prisma.badge.findMany({ select: { code: true, name: true, description: true, criteria: true, thresholds: true } }),
      this.prisma.studentBadge.findMany({ where: { studentId }, select: { awardedAt: true, streakCount: true, level: true, badge: { select: { code: true } } } }),
    ]);
    const earned = new Map(mine.map((r) => [r.badge.code, r]));
    const order = (code: string) => {
      const i = POSITIVE_BADGE_CODES.indexOf(code);
      return i === -1 ? POSITIVE_BADGE_CODES.length : i;
    };
    return catalog
      .sort((a, b) => order(a.code) - order(b.code) || a.code.localeCompare(b.code))
      .map((b) => {
        const e = earned.get(b.code);
        const maxLevel = b.thresholds.length;
        const level = e ? Math.min(e.level, maxLevel) : 0;
        const nextTarget = level < maxLevel ? b.thresholds[level] : null;
        return {
          code: b.code,
          name: b.name,
          description: renderBadgeText(b.description, b.thresholds[Math.max(level, 1) - 1]),
          howTo: renderBadgeText(b.criteria, nextTarget ?? b.thresholds[maxLevel - 1]),
          earned: !!e,
          awardedAt: e ? e.awardedAt.toISOString() : null,
          streakCount: e ? e.streakCount : 0,
          level,
          maxLevel,
          nextTarget,
        };
      });
  }

  /** Códigos ya ganados por el alumno (validación del escaparate). */
  async earnedCodes(studentId: string) {
    const rows = await this.prisma.studentBadge.findMany({ where: { studentId }, select: { badge: { select: { code: true } } } });
    return new Set(rows.map((r) => r.badge.code));
  }

  /** Resumen agregado por salón: solo conteos, orden alfabético fijo (sin rankings ni alumnos). */
  async summary(classroomId: string) {
    // El orden se fija aquí y no en la base: el collation de Postgres ignora el guion bajo y cambiaría el orden.
    const catalog = (await this.prisma.badge.findMany()).sort((a, b) => (a.code < b.code ? -1 : a.code > b.code ? 1 : 0));
    const rows = await this.prisma.$queryRaw<{ code: string; count: bigint }[]>(Prisma.sql`
      SELECT b.code, COUNT(*) AS count
      FROM student_badges sb
      JOIN badges b ON b.id = sb.badge_id
      JOIN classroom_members cm ON cm.student_id = sb.student_id AND cm.classroom_id = ${classroomId}::uuid
      GROUP BY b.code`);
    const counts = new Map(rows.map((r) => [r.code, Number(r.count)]));
    return catalog.map((b) => ({ code: b.code, name: b.name, count: counts.get(b.code) ?? 0 }));
  }
}
