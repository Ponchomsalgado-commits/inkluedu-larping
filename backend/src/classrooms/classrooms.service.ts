import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { conflict, notFound } from '../common/app-exception';
import { crearCodigo, insertarConCodigoUnico, largoCodigo } from '../common/codes';
import { PrismaService } from '../prisma/prisma.service';
import { CreateClassroomDto } from './dto/classroom.dto';

@Injectable()
export class ClassroomsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(teacherId: string, dto: CreateClassroomDto) {
    const c = await insertarConCodigoUnico(dto.type, (joinCode) =>
      this.prisma.classroom.create({ data: { teacherId, name: dto.name.trim(), type: dto.type, joinCode } }),
    );
    return { id: c.id, name: c.name, type: c.type, joinCode: c.joinCode, active: c.active, createdAt: c.createdAt.toISOString() };
  }

  async mine(user: { id: string; role: string }) {
    if (user.role === 'PROFESOR') {
      const rows = await this.prisma.classroom.findMany({
        where: { teacherId: user.id },
        include: { _count: { select: { members: true } } },
        orderBy: { createdAt: 'desc' },
      });
      return rows.map((c) => ({
        id: c.id, name: c.name, type: c.type, joinCode: c.joinCode, memberCount: c._count.members, createdAt: c.createdAt.toISOString(),
      }));
    }
    const rows = await this.prisma.classroom.findMany({
      where: { active: true, members: { some: { studentId: user.id } } },
      include: { _count: { select: { members: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((c) => ({ id: c.id, name: c.name, type: c.type, memberCount: c._count.members, createdAt: c.createdAt.toISOString() }));
  }

  /** Salón del profesor o 404 (nunca revela salones ajenos). */
  async findOwned(teacherId: string, id: string) {
    const c = await this.prisma.classroom.findFirst({ where: { id, teacherId } });
    if (!c) throw notFound('El salón no existe');
    return c;
  }

  async members(teacherId: string, id: string) {
    await this.findOwned(teacherId, id);
    const rows = await this.prisma.classroomMember.findMany({
      where: { classroomId: id },
      include: { student: { select: { name: true, avatarId: true } } },
      orderBy: { joinedAt: 'asc' },
    });
    // Minimización de datos: sin correo.
    return rows.map((m) => ({
      studentId: m.studentId,
      name: m.student.name,
      avatarId: m.student.avatarId,
      joinedAt: m.joinedAt.toISOString(),
    }));
  }

  /**
   * Unirse por código. Transacción que bloquea la fila del salón (SELECT ... FOR UPDATE):
   * una tutoría INDIVIDUAL admite un solo alumno aunque lleguen dos peticiones a la vez. Idempotente.
   */
  async join(studentId: string, rawCode: string) {
    const joinCode = rawCode.trim().toUpperCase();
    return this.prisma.$transaction(async (tx) => {
      const found = await tx.$queryRaw<{ id: string; name: string; type: string }[]>(
        Prisma.sql`SELECT id, name, type FROM classrooms WHERE join_code = ${joinCode} AND active = true FOR UPDATE`,
      );
      const c = found[0];
      if (!c) throw notFound('Código de salón inválido');
      const already = await tx.classroomMember.findUnique({
        where: { classroomId_studentId: { classroomId: c.id, studentId } },
      });
      if (!already) {
        if (c.type === 'INDIVIDUAL') {
          const count = await tx.classroomMember.count({ where: { classroomId: c.id } });
          if (count >= 1) throw conflict('Esta tutoría ya tiene un alumno', 'CLASSROOM_FULL');
        }
        await tx.classroomMember.create({ data: { classroomId: c.id, studentId } });
      }
      return { id: c.id, name: c.name, type: c.type };
    });
  }

  async regenerateCode(teacherId: string, id: string) {
    const c = await this.findOwned(teacherId, id);
    const updated = await insertarConCodigoUnico(
      c.type as 'GRUPO' | 'INDIVIDUAL',
      (joinCode) => this.prisma.classroom.update({ where: { id }, data: { joinCode } }),
      undefined,
      (largo) => crearCodigo(largo),
    );
    return { joinCode: updated.joinCode };
  }

  async removeMember(teacherId: string, id: string, studentId: string) {
    await this.findOwned(teacherId, id);
    const r = await this.prisma.classroomMember.deleteMany({ where: { classroomId: id, studentId } });
    if (r.count === 0) throw notFound('El alumno no pertenece al salón');
  }

  /** Tablero: una celda por alumno x asignación (estado según SQL de la sección Sprint 5). */
  async progress(teacherId: string, id: string) {
    await this.findOwned(teacherId, id);
    const [assignments, members] = await Promise.all([
      this.prisma.assignment.findMany({ where: { classroomId: id }, orderBy: [{ dueDate: 'asc' }, { createdAt: 'asc' }] }),
      this.prisma.classroomMember.findMany({ where: { classroomId: id }, include: { student: { select: { name: true, avatarId: true } } } }),
    ]);
    const students = members
      .map((m) => ({ studentId: m.studentId, name: m.student.name, avatarId: m.student.avatarId }))
      .sort((a, b) => a.name.localeCompare(b.name, 'es') || a.studentId.localeCompare(b.studentId));
    const attempts = assignments.length
      ? await this.prisma.attempt.findMany({
          where: { assignmentId: { in: assignments.map((a) => a.id) }, studentId: { in: students.map((s) => s.studentId) } },
        })
      : [];
    const byKey = new Map(attempts.map((a) => [`${a.assignmentId}:${a.studentId}`, a]));
    const now = new Date();
    const cells = assignments.flatMap((a) =>
      students.map((s) => {
        const att = byKey.get(`${a.id}:${s.studentId}`);
        const estado = att ? 'completado' : a.dueDate < now ? 'atrasado' : 'pendiente';
        return {
          studentId: s.studentId,
          assignmentId: a.id,
          estado,
          score: att?.score ?? null,
          total: att?.total ?? null,
          late: att ? att.late : null,
          submittedAt: att ? att.submittedAt.toISOString() : null,
        };
      }),
    );
    return {
      assignments: assignments.map((a) => ({ id: a.id, title: a.title, dueDate: a.dueDate.toISOString() })),
      students,
      cells,
    };
  }
}
