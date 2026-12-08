import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { Prisma } from '@prisma/client';
import { ATTEMPT_SUBMITTED } from '../attempts/attempts.service';
import { howToFor } from '../catalog/badge-howto';
import { PrismaService } from '../prisma/prisma.service';
import { POSITIVE_BADGE_CODES } from '../templates/seed-schemas';
import { BADGE_RULES, BadgeRule, RuleContext } from './rules';

@Injectable()
export class BadgesService {
  private readonly logger = new Logger('Badges');
  /** Reglas inyectables para pruebas; por defecto, la lista oficial. */
  rules: BadgeRule[] = BADGE_RULES;
  private readonly pending = new Set<Promise<void>>();

  constructor(private readonly prisma: PrismaService) {}

  /** Asíncrono: nunca retrasa ni afecta la respuesta al alumno. */
  @OnEvent(ATTEMPT_SUBMITTED, { async: true })
  async alEnviarIntento(e: { studentId: string; assignmentId: string }) {
    const job = (async () => {
      try {
        await this.evaluarReglas(e.studentId, e.assignmentId);
      } catch (err) {
        this.logger.error(`Falló la evaluación de badges: ${(err as Error).message}`);
      }
    })();
    this.pending.add(job);
    await job.finally(() => this.pending.delete(job));
  }

  /** Espera a que terminen las evaluaciones en curso (útil en pruebas y en el apagado). */
  async whenIdle() {
    while (this.pending.size) await Promise.all([...this.pending]);
  }

  async evaluarReglas(studentId: string, assignmentId: string) {
    const attempts = await this.prisma.attempt.findMany({
      where: { studentId },
      include: { assignment: { select: { createdAt: true } } },
      orderBy: { submittedAt: 'asc' },
    });
    const currentRow = attempts.find((a) => a.assignmentId === assignmentId);
    if (!currentRow) return;
    const assignment = await this.prisma.assignment.findUnique({ where: { id: assignmentId }, select: { mediaKeys: true } });
    const views = await this.prisma.assignmentMaterialView.findMany({
      where: { assignmentId, studentId, viewedAt: { lte: currentRow.submittedAt } },
    });
    const toFact = (a: (typeof attempts)[number]) => ({
      assignmentId: a.assignmentId,
      submittedAt: a.submittedAt,
      assignmentCreatedAt: a.assignment.createdAt,
    });
    const ctx: RuleContext = {
      current: toFact(currentRow),
      all: attempts.map(toFact),
      mediaKeys: assignment?.mediaKeys ?? [],
      viewedKeys: views.map((v) => v.mediaKey),
    };
    const catalog = await this.prisma.badge.findMany();
    for (const rule of this.rules) {
      const badge = catalog.find((b) => b.code === rule.code);
      if (!badge) continue;
      const r = rule.evaluate(ctx);
      if (!r.earned) continue;
      const streak = r.streakCount ?? 1;
      if (rule.updatesStreak) {
        await this.prisma.$executeRaw(Prisma.sql`
          INSERT INTO student_badges (student_id, badge_id, streak_count)
          VALUES (${studentId}::uuid, ${badge.id}::uuid, ${streak})
          ON CONFLICT (student_id, badge_id) DO UPDATE SET streak_count = EXCLUDED.streak_count`);
      } else {
        await this.prisma.$executeRaw(Prisma.sql`
          INSERT INTO student_badges (student_id, badge_id, streak_count)
          VALUES (${studentId}::uuid, ${badge.id}::uuid, ${streak})
          ON CONFLICT (student_id, badge_id) DO NOTHING`);
      }
    }
  }

  async myBadges(studentId: string) {
    const rows = await this.prisma.studentBadge.findMany({
      where: { studentId },
      include: { badge: true },
      orderBy: { awardedAt: 'asc' },
    });
    return rows.map((r) => ({
      code: r.badge.code,
      name: r.badge.name,
      description: r.badge.description,
      awardedAt: r.awardedAt.toISOString(),
      streakCount: r.streakCount,
    }));
  }

  /** Todo el catálogo (ganadas o no), en el orden oficial; una sola pasada por cada tabla. */
  async allBadges(studentId: string) {
    const [catalog, mine] = await Promise.all([
      this.prisma.badge.findMany({ select: { code: true, name: true, description: true, criteria: true } }),
      this.prisma.studentBadge.findMany({ where: { studentId }, select: { awardedAt: true, streakCount: true, badge: { select: { code: true } } } }),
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
        return {
          code: b.code,
          name: b.name,
          description: b.description,
          howTo: howToFor(b.code, b.criteria),
          earned: !!e,
          awardedAt: e ? e.awardedAt.toISOString() : null,
          streakCount: e ? e.streakCount : 0,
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
    const catalog = await this.prisma.badge.findMany({ orderBy: { code: 'asc' } });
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
