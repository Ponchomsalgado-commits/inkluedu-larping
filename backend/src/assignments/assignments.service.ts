import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Prisma } from '@prisma/client';
import { badRequest, conflict, notFound } from '../common/app-exception';
import { BADGES_EVALUATE } from '../badges/events';
import { ActivitiesService } from '../activities/activities.service';
import { ClassroomsService } from '../classrooms/classrooms.service';
import { MediaService } from '../media/media.service';
import { PrismaService } from '../prisma/prisma.service';
import { BulkAssignmentDto, CreateAssignmentDto, UpdateAssignmentDto } from './dto/assignment.dto';
import { calificar, Pregunta, RespuestaIn } from '../attempts/scoring';
import { stripCorrecta } from './strip';

/** Una actividad solo de material no tiene minijuego: no hay nada que entregar, así que no admite fecha límite. */
const sinFechaSinMinijuego = () =>
  badRequest('Una actividad solo de material (sin minijuego) no lleva fecha de entrega', [{ field: '/dueDate', message: 'No aplica a actividades sin minijuego' }], 'DUE_DATE_NOT_ALLOWED');

@Injectable()
export class AssignmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activities: ActivitiesService,
    private readonly classrooms: ClassroomsService,
    private readonly media: MediaService,
    private readonly events: EventEmitter2,
  ) {}

  /** Publica: valida dueño de actividad y salón, y congela el contenido (snapshot inmutable). */
  async create(teacherId: string, dto: CreateAssignmentDto) {
    const [a] = await this.publish(teacherId, dto.activityId, [dto.classroomId], dto.dueDate, dto.allowLate);
    return {
      id: a.id,
      activityId: a.activityId,
      classroomId: a.classroomId,
      title: a.title,
      templateType: a.templateType,
      templateSkin: a.templateSkin,
      dueDate: a.dueDate?.toISOString() ?? null,
      allowLate: a.allowLate,
      createdAt: a.createdAt.toISOString(),
    };
  }

  /** Publica la misma actividad en varios salones: todo o nada (una transacción). */
  async bulk(teacherId: string, dto: BulkAssignmentDto) {
    const created = await this.publish(teacherId, dto.activityId, dto.classroomIds, dto.dueDate, dto.allowLate);
    return created.map((a) => ({ id: a.id, classroomId: a.classroomId }));
  }

  /**
   * Lógica única de publicación (individual y masiva). Valida todo ANTES de escribir y crea todos los
   * snapshots en una sola transacción; un salón ajeno o inexistente -> 404 sin crear nada.
   */
  private async publish(teacherId: string, activityId: string, classroomIds: string[], dueDateIso?: string | null, allowLate?: boolean) {
    const activity = await this.activities.findOwned(teacherId, activityId);
    const ids = [...new Set(classroomIds)];
    const classrooms = await this.prisma.classroom.findMany({
      where: { id: { in: ids }, teacherId },
      select: { id: true, active: true },
    });
    if (classrooms.length !== ids.length) throw notFound('El salón no existe');
    if (activity.archivedAt) throw conflict('La actividad está archivada', 'ACTIVITY_ARCHIVED');
    if (classrooms.some((c) => !c.active)) throw conflict('El salón está inactivo', 'CLASSROOM_INACTIVE');
    const template = activity.templateId
      ? await this.prisma.gameTemplate.findUnique({ where: { id: activity.templateId } })
      : null;
    // Sin fecha (null u omitida): la entrega no es obligatoria en una fecha y nunca queda atrasada.
    const dueDate = dueDateIso ? new Date(dueDateIso) : null;
    if (dueDate && Number.isNaN(dueDate.getTime())) throw badRequest('Fecha límite inválida', [{ field: '/dueDate', message: 'Fecha inválida' }]);
    if (dueDate && !template) throw sinFechaSinMinijuego();
    // Se conserva el orden pedido por el cliente.
    return this.prisma.$transaction(
      ids.map((classroomId) =>
        this.prisma.assignment.create({
          data: {
            activityId: activity.id,
            classroomId,
            title: activity.title,
            templateType: template?.type ?? null,
            templateSkin: template?.skin ?? null,
            contentSnapshot: (activity.contentJson as any) ?? undefined,
            mediaKeys: activity.mediaKeys,
            instructions: activity.instructions,
            settingsSnapshot: (activity.settingsJson as any) ?? { letra: 20, espaciado: false },
            dueDate,
            allowLate: allowLate ?? true,
          },
        }),
      ),
    );
  }

  /** Asignaciones publicadas por el profesor (solo de sus salones), más recientes primero por fecha límite. */
  async listForTeacher(teacherId: string) {
    const rows = await this.prisma.assignment.findMany({
      where: { classroom: { teacherId } },
      include: { classroom: { select: { name: true, _count: { select: { members: true } } } }, _count: { select: { attempts: true } } },
      orderBy: [{ dueDate: 'desc' }, { createdAt: 'desc' }],
    });
    return rows.map((a) => ({
      id: a.id,
      title: a.title,
      classroomId: a.classroomId,
      classroomName: a.classroom.name,
      dueDate: a.dueDate?.toISOString() ?? null,
      allowLate: a.allowLate,
      templateType: a.templateType,
      templateSkin: a.templateSkin,
      submittedCount: a._count.attempts,
      memberCount: a.classroom._count.members,
      editedAt: a.editedAt?.toISOString() ?? null,
    }));
  }

  /** Bandeja del alumno, ordenada por fecha límite. */
  async me(studentId: string) {
    const rows = await this.prisma.assignment.findMany({
      where: { classroom: { active: true, members: { some: { studentId } } } },
      include: { classroom: { select: { name: true } }, attempts: { where: { studentId }, select: { id: true } } },
      orderBy: [{ dueDate: 'asc' }, { createdAt: 'asc' }],
    });
    const now = new Date();
    return rows.map((a) => ({
      id: a.id,
      title: a.title,
      classroomId: a.classroomId,
      classroomName: a.classroom.name,
      dueDate: a.dueDate?.toISOString() ?? null,
      estado: a.attempts.length > 0 ? 'completada' : a.dueDate && a.dueDate < now ? 'atrasada' : 'pendiente',
      templateType: a.templateType,
      templateSkin: a.templateSkin,
      hasMaterial: a.mediaKeys.length > 0,
      editedAt: a.editedAt?.toISOString() ?? null,
    }));
  }

  /** Asignación de un salón del profesor; si no es suya, 404 (no se revela que existe). */
  private async findForTeacherOrFail(assignmentId: string, teacherId: string) {
    const a = await this.prisma.assignment.findFirst({
      where: { id: assignmentId, classroom: { teacherId } },
      include: { classroom: { select: { name: true } } },
    });
    if (!a) throw notFound('La asignación no existe');
    return a;
  }

  private async detail(a: Awaited<ReturnType<AssignmentsService['findForTeacherOrFail']>>) {
    return {
      id: a.id,
      title: a.title,
      classroomId: a.classroomId,
      classroomName: a.classroom.name,
      templateType: a.templateType ?? null,
      dueDate: a.dueDate?.toISOString() ?? null,
      allowLate: a.allowLate,
      instructions: a.instructions,
      mediaKeys: a.mediaKeys,
      media: await this.media.describeKeys(a.mediaKeys),
      editedAt: a.editedAt?.toISOString() ?? null,
    };
  }

  async getForTeacher(assignmentId: string, teacherId: string) {
    return this.detail(await this.findForTeacherOrFail(assignmentId, teacherId));
  }

  /**
   * Edita lo ya publicado: fecha y hora de entrega, entregas tardías, material e instrucciones.
   * Solo cambia lo que se envía. Las preguntas del minijuego no se tocan (ya hay intentos
   * calificados con ellas). Marca `editedAt` para que los alumnos vean el aviso de cambios.
   */
  async update(assignmentId: string, teacherId: string, dto: UpdateAssignmentDto) {
    const a = await this.findForTeacherOrFail(assignmentId, teacherId);
    const data: Record<string, unknown> = {};
    if (dto.dueDate !== undefined) {
      const due = dto.dueDate ? new Date(dto.dueDate) : null;
      if (due && Number.isNaN(due.getTime())) throw badRequest('Fecha límite inválida', [{ field: '/dueDate', message: 'Fecha inválida' }]);
      if (due && !a.templateType) throw sinFechaSinMinijuego();
      data.dueDate = due;
    }
    if (dto.allowLate !== undefined) data.allowLate = dto.allowLate;
    if (dto.instructions !== undefined) data.instructions = dto.instructions?.trim() || null;
    if (dto.mediaKeys !== undefined) {
      const keys = [...new Set(dto.mediaKeys)];
      // Lo que ya tenía la asignación se puede conservar aunque se haya quitado de «Mi material».
      const nuevas = keys.filter((k) => !a.mediaKeys.includes(k));
      await this.media.assertOwned(teacherId, nuevas);
      const vivas = nuevas.length
        ? await this.prisma.media.count({ where: { key: { in: nuevas }, deletedAt: null } })
        : 0;
      if (vivas !== nuevas.length) throw badRequest('Hay material que ya eliminaste', [{ field: '/mediaKeys', message: 'Material eliminado' }]);
      data.mediaKeys = keys;
    }
    if (Object.keys(data).length === 0) return this.detail(a);
    const updated = await this.prisma.assignment.update({
      where: { id: a.id },
      data: { ...data, editedAt: new Date() },
      include: { classroom: { select: { name: true } } },
    });
    return this.detail(updated);
  }

  /** Asignación visible solo para miembros del salón; si no, 404. */
  async findForStudentOrFail(assignmentId: string, studentId: string) {
    const a = await this.prisma.assignment.findFirst({
      where: { id: assignmentId, classroom: { members: { some: { studentId } } } },
    });
    if (!a) throw notFound('La asignación no existe');
    return a;
  }

  async play(assignmentId: string, studentId: string) {
    const a = await this.findForStudentOrFail(assignmentId, studentId);
    const attempt = await this.prisma.attempt.findUnique({
      where: { assignmentId_studentId: { assignmentId, studentId } },
      select: { score: true, total: true, late: true },
    });
    return {
      id: a.id,
      title: a.title,
      dueDate: a.dueDate?.toISOString() ?? null,
      editedAt: a.editedAt?.toISOString() ?? null,
      templateType: a.templateType,
      templateSkin: a.templateSkin,
      contentSnapshot: a.contentSnapshot == null ? null : stripCorrecta(a.contentSnapshot as Record<string, unknown>),
      media: await this.media.describeKeys(a.mediaKeys),
      instructions: a.instructions,
      settings: a.settingsSnapshot as Record<string, unknown>,
      attempt: attempt ?? null,
    };
  }

  /** Evidencia para la badge EXPLORADOR: el alumno abrió una pieza de material. */
  async materialViewed(assignmentId: string, studentId: string, key: string) {
    const a = await this.findForStudentOrFail(assignmentId, studentId);
    if (!a.mediaKeys.includes(key)) throw badRequest('El material no pertenece a la asignación', [{ field: '/key', message: 'Clave desconocida' }]);
    await this.prisma.assignmentMaterialView.upsert({
      where: { assignmentId_studentId_mediaKey: { assignmentId, studentId, mediaKey: key } },
      update: {},
      create: { assignmentId, studentId, mediaKey: key },
    });
    this.events.emit(BADGES_EVALUATE, { studentId });
  }

  /**
   * Guarda el mejor resultado del alumno en modo práctica (solo para la insignia «Superándote»).
   * Solo si ya entregó la actividad real (409): antes de eso la práctica no existe. Un resultado
   * peor que el guardado no lo reemplaza. No lo ve el profesor ni entra al tablero.
   */
  async savePractice(assignmentId: string, studentId: string, respuestas: RespuestaIn[]) {
    const a = await this.findForStudentOrFail(assignmentId, studentId);
    const entregada = await this.prisma.attempt.findUnique({
      where: { assignmentId_studentId: { assignmentId, studentId } },
      select: { id: true },
    });
    if (!entregada) throw conflict('Primero entrega la actividad para poder practicarla', 'PRACTICE_NOT_AVAILABLE');
    // El móvil no conoce las respuestas correctas (el snapshot que recibe no las trae): califica el servidor.
    const preguntas = ((a.contentSnapshot as { preguntas?: Pregunta[] } | null)?.preguntas ?? []) as Pregunta[];
    if (preguntas.length === 0) throw badRequest('Esta asignación no tiene minijuego que practicar');
    const { score, total } = calificar(preguntas, respuestas);
    // Una sola sentencia: dos prácticas simultáneas no pueden dejar un resultado peor que el mejor
    // (se compara por fracción, sin dividir). Devuelve 1 si insertó o mejoró, 0 si no cambió nada.
    const cambios = await this.prisma.$executeRaw(Prisma.sql`
      INSERT INTO practice_results (assignment_id, student_id, score, total)
      VALUES (${assignmentId}::uuid, ${studentId}::uuid, ${score}, ${total})
      ON CONFLICT (assignment_id, student_id) DO UPDATE
        SET score = EXCLUDED.score, total = EXCLUDED.total, updated_at = now()
        WHERE EXCLUDED.score * practice_results.total > practice_results.score * EXCLUDED.total`);
    if (cambios > 0) this.events.emit(BADGES_EVALUATE, { studentId });
  }
}
