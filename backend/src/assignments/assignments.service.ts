import { Injectable } from '@nestjs/common';
import { badRequest, conflict, notFound } from '../common/app-exception';
import { ActivitiesService } from '../activities/activities.service';
import { ClassroomsService } from '../classrooms/classrooms.service';
import { MediaService } from '../media/media.service';
import { PrismaService } from '../prisma/prisma.service';
import { BulkAssignmentDto, CreateAssignmentDto } from './dto/assignment.dto';
import { stripCorrecta } from './strip';

@Injectable()
export class AssignmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activities: ActivitiesService,
    private readonly classrooms: ClassroomsService,
    private readonly media: MediaService,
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
    }));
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
  }
}
