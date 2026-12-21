import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { conflict, notFound } from '../common/app-exception';
import { crearCodigo, insertarConCodigoUnico, largoCodigo } from '../common/codes';
import { PrismaService } from '../prisma/prisma.service';
import { CreateClassroomDto, UpdateMemberDto } from './dto/classroom.dto';

const collator = new Intl.Collator('es');

/** Apellidos y luego nombre, sin apellidos al final (collation `es`); el id desempata. */
function byLastThenName(
  a: { lastName: string | null; name: string; studentId: string },
  b: { lastName: string | null; name: string; studentId: string },
) {
  if ((a.lastName === null) !== (b.lastName === null)) return a.lastName === null ? 1 : -1;
  return (
    (a.lastName !== null && b.lastName !== null ? collator.compare(a.lastName, b.lastName) : 0) ||
    collator.compare(a.name, b.name) ||
    a.studentId.localeCompare(b.studentId)
  );
}

/** Inicial del primer apellido ("García López" -> "G."), o null. */
function lastInitialOf(lastName: string | null): string | null {
  const first = lastName?.trim().split(/\s+/)[0];
  const ch = first ? Array.from(first)[0] : undefined;
  return ch ? `${ch.toLocaleUpperCase('es')}.` : null;
}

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
      select: { studentId: true, joinedAt: true, nameOverride: true, lastNameOverride: true, student: { select: { name: true, lastName: true, avatarId: true } } },
    });
    // Minimización de datos: sin correo.
    return rows.map((m) => this.toMember(m)).sort(byLastThenName);
  }

  private toMember(m: {
    studentId: string;
    joinedAt: Date;
    nameOverride: string | null;
    lastNameOverride: string | null;
    student: { name: string; lastName: string | null; avatarId: string | null };
  }) {
    return {
      studentId: m.studentId,
      name: m.nameOverride ?? m.student.name,
      lastName: m.lastNameOverride ?? m.student.lastName,
      avatarId: m.student.avatarId,
      joinedAt: m.joinedAt.toISOString(),
    };
  }

  /** El profesor corrige nombre/apellidos de un alumno de su salón (404 si no es miembro). */
  async updateMember(teacherId: string, id: string, studentId: string, dto: UpdateMemberDto) {
    await this.findOwned(teacherId, id);
    const m = await this.prisma.classroomMember.findUnique({
      where: { classroomId_studentId: { classroomId: id, studentId } },
      select: { studentId: true },
    });
    if (!m) throw notFound('El alumno no pertenece al salón');
    // La corrección vale solo para este salón: el nombre real del alumno no cambia
    // (otros profesores y compañeros siguen viendo el suyo).
    const data: { nameOverride?: string; lastNameOverride?: string } = {};
    if (dto.name !== undefined) data.nameOverride = dto.name;
    if (dto.lastName !== undefined) data.lastNameOverride = dto.lastName;
    return this.toMember(
      await this.prisma.classroomMember.update({
        where: { classroomId_studentId: { classroomId: id, studentId } },
        data,
        select: {
          studentId: true,
          joinedAt: true,
          nameOverride: true,
          lastNameOverride: true,
          student: { select: { name: true, lastName: true, avatarId: true } },
        },
      }),
    );
  }

  /**
   * Vista del alumno: tareas del salón y compañeros. Nunca correos ni calificaciones;
   * de los compañeros solo nombre, inicial del apellido, foto e insignias elegidas.
   */
  async overview(studentId: string, id: string) {
    const c = await this.prisma.classroom.findFirst({
      where: { id, members: { some: { studentId } } },
      select: { id: true, name: true, type: true, teacher: { select: { name: true, lastName: true } } },
    });
    if (!c) throw notFound('El salón no existe');
    const [assignments, members] = await Promise.all([
      this.prisma.assignment.findMany({
        where: { classroomId: id },
        select: { id: true, title: true, dueDate: true, editedAt: true, mediaKeys: true, attempts: { where: { studentId }, select: { id: true } } },
        orderBy: [{ dueDate: 'asc' }, { createdAt: 'asc' }],
      }),
      c.type === 'INDIVIDUAL'
        ? Promise.resolve([])
        : this.prisma.classroomMember.findMany({
            where: { classroomId: id },
            select: { studentId: true, student: { select: { name: true, lastName: true, avatarId: true, showcase: true } } },
          }),
    ]);
    const codes = [...new Set(members.flatMap((m) => m.student.showcase))];
    const badges = codes.length
      ? await this.prisma.badge.findMany({ where: { code: { in: codes } }, select: { code: true, name: true } })
      : [];
    const badgeName = new Map(badges.map((b) => [b.code, b.name]));
    const now = new Date();
    return {
      id: c.id,
      name: c.name,
      type: c.type,
      teacher: { name: c.teacher.name, lastName: c.teacher.lastName },
      assignments: assignments.map((a) => ({
        id: a.id,
        title: a.title,
        dueDate: a.dueDate?.toISOString() ?? null,
        estado: a.attempts.length > 0 ? 'completada' : a.dueDate && a.dueDate < now ? 'atrasada' : 'pendiente',
        hasMaterial: a.mediaKeys.length > 0,
        editedAt: a.editedAt?.toISOString() ?? null,
      })),
      classmates: members
        .map((m) => ({
          studentId: m.studentId,
          name: m.student.name,
          lastName: m.student.lastName,
          lastInitial: lastInitialOf(m.student.lastName),
          avatarId: m.student.avatarId,
          isMe: m.studentId === studentId,
          showcase: m.student.showcase.filter((code) => badgeName.has(code)).map((code) => ({ code, name: badgeName.get(code)! })),
        }))
        .sort(byLastThenName)
        .map(({ lastName: _omit, ...rest }) => rest),
    };
  }

  /** El alumno sale del salón: solo se borra la pertenencia; los intentos se conservan. */
  async leave(studentId: string, id: string) {
    const r = await this.prisma.classroomMember.deleteMany({ where: { classroomId: id, studentId } });
    if (r.count === 0) throw notFound('No perteneces a este salón');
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
      this.prisma.classroomMember.findMany({ where: { classroomId: id }, select: { studentId: true, nameOverride: true, lastNameOverride: true, student: { select: { name: true, lastName: true, avatarId: true } } } }),
    ]);
    const students = members
      .map((m) => ({ studentId: m.studentId, name: m.nameOverride ?? m.student.name, lastName: m.lastNameOverride ?? m.student.lastName, avatarId: m.student.avatarId }))
      .sort(byLastThenName);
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
        const estado = att ? 'completado' : a.dueDate && a.dueDate < now ? 'atrasado' : 'pendiente';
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
      assignments: assignments.map((a) => ({ id: a.id, title: a.title, dueDate: a.dueDate?.toISOString() ?? null })),
      students,
      cells,
    };
  }
}
