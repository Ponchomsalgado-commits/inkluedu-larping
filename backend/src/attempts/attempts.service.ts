import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { AssignmentsService } from '../assignments/assignments.service';
import { badRequest, conflict, forbidden } from '../common/app-exception';
import { PrismaService } from '../prisma/prisma.service';
import { EnviarIntentoDto } from './dto/attempt.dto';
import { calificar, Pregunta } from './scoring';

export const ATTEMPT_SUBMITTED = 'attempt.submitted';

@Injectable()
export class AttemptsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly assignments: AssignmentsService,
    private readonly events: EventEmitter2,
  ) {}

  /** Envío idempotente de un intento (documentacion.md 3.6, corregido). */
  async enviar(dto: EnviarIntentoDto, studentId: string) {
    // 1. Idempotencia por id, verificando que sea del mismo alumno (409 si es ajeno).
    const porId = await this.loadResult({ id: dto.id });
    if (porId) return this.ownOrConflict(porId, studentId);

    // 2. Ya hay un intento para esta asignación (otro id): se devuelve ese.
    const previo = await this.loadResult({ assignmentId: dto.assignmentId, studentId });
    if (previo) return previo.resultado;

    // 3. La asignación debe ser de un salón del alumno.
    const a = await this.assignments.findForStudentOrFail(dto.assignmentId, studentId);
    const preguntas = ((a.contentSnapshot as { preguntas?: Pregunta[] } | null)?.preguntas ?? []) as Pregunta[];
    if (preguntas.length === 0) throw badRequest('Esta asignación no tiene minijuego que calificar');

    // 4-5. Cada pregunta una vez, todas respondidas, calificación por id de opción.
    const { score, total, detalle } = calificar(preguntas, dto.respuestas);

    const late = a.dueDate != null && new Date() > a.dueDate;
    if (late && !a.allowLate) throw forbidden('La fecha límite ya pasó', 'DEADLINE_PASSED');

    // 6. Transacción con ON CONFLICT DO NOTHING (cubre PK de id y UNIQUE(assignment, student)).
    const inserted = await this.prisma.$transaction(async (tx) => {
      const n = await tx.$executeRaw`
        INSERT INTO attempts (id, assignment_id, student_id, score, total, late)
        VALUES (${dto.id}::uuid, ${a.id}::uuid, ${studentId}::uuid, ${score}, ${total}, ${late})
        ON CONFLICT DO NOTHING`;
      if (n === 0) return false;
      await tx.attemptAnswer.createMany({
        data: detalle.map((d) => ({
          attemptId: dto.id,
          questionId: d.questionId,
          optionId: d.optionId,
          isCorrect: d.isCorrect,
          responseMs: d.responseMs,
        })),
      });
      return true;
    });

    if (!inserted) {
      // Carrera: otro envío ganó. Se devuelve el guardado (si el id es ajeno, 409).
      const guardado =
        (await this.loadResult({ id: dto.id })) ?? (await this.loadResult({ assignmentId: a.id, studentId }));
      if (!guardado) throw conflict('Intento inválido', 'ATTEMPT_CONFLICT');
      return this.ownOrConflict(guardado, studentId);
    }

    this.events.emit(ATTEMPT_SUBMITTED, { studentId, assignmentId: a.id });
    return { score, total, late, detalle: detalle.map((d) => ({ questionId: d.questionId, isCorrect: d.isCorrect })) };
  }

  private ownOrConflict(row: { studentId: string; resultado: Resultado }, studentId: string) {
    if (row.studentId !== studentId) throw conflict('Intento inválido', 'ATTEMPT_ID_TAKEN');
    return row.resultado;
  }

  private async loadResult(where: { id: string } | { assignmentId: string; studentId: string }) {
    const att =
      'id' in where
        ? await this.prisma.attempt.findUnique({ where: { id: where.id }, include: { answers: true, assignment: { select: { contentSnapshot: true } } } })
        : await this.prisma.attempt.findUnique({
            where: { assignmentId_studentId: { assignmentId: where.assignmentId, studentId: where.studentId } },
            include: { answers: true, assignment: { select: { contentSnapshot: true } } },
          });
    if (!att) return null;
    const order = ((att.assignment.contentSnapshot as { preguntas?: { id: string }[] } | null)?.preguntas ?? []).map((p) => p.id);
    const detalle = [...att.answers]
      .sort((x, y) => order.indexOf(x.questionId) - order.indexOf(y.questionId))
      .map((d) => ({ questionId: d.questionId, isCorrect: d.isCorrect }));
    return { studentId: att.studentId, resultado: { score: att.score, total: att.total, late: att.late, detalle } as Resultado };
  }
}

interface Resultado {
  score: number;
  total: number;
  late: boolean;
  detalle: { questionId: string; isCorrect: boolean }[];
}
