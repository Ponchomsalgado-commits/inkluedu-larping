import { BadgesService } from '../src/badges/badges.service';
import { randomUUID } from 'node:crypto';
import { crearActividad, crearSalon, createTestApp, escenario, plantilla, publicar, registrar, resetDb, TestCtx, contenido } from './helpers';

describe('Roles y acceso cruzado (e2e)', () => {
  let ctx: TestCtx;
  beforeAll(async () => (ctx = await createTestApp()));
  afterAll(() => ctx.app.close());
  beforeEach(() => resetDb(ctx.prisma, ctx.app.get(BadgesService)));

  it('[7.1] alumno llama a endpoints de profesor -> 403', async () => {
    const alumno = await registrar(ctx, 'ESTUDIANTE');
    const t = await plantilla(ctx);
    const id = randomUUID();
    const calls = [
      ctx.http().post('/api/v1/classrooms').set(alumno.auth).send({ name: 'X', type: 'GRUPO' }),
      ctx.http().get('/api/v1/templates').set(alumno.auth),
      ctx.http().get('/api/v1/activities').set(alumno.auth),
      ctx.http().post('/api/v1/activities').set(alumno.auth).send({ templateId: t.id, title: 'x', contentJson: contenido(), mediaKeys: [] }),
      ctx.http().get('/api/v1/media').set(alumno.auth),
      ctx.http().post('/api/v1/assignments').set(alumno.auth).send({ activityId: id, classroomId: id, dueDate: new Date().toISOString() }),
      ctx.http().get(`/api/v1/classrooms/${id}/members`).set(alumno.auth),
      ctx.http().get(`/api/v1/classrooms/${id}/progress`).set(alumno.auth),
      ctx.http().post(`/api/v1/classrooms/${id}/regenerate-code`).set(alumno.auth),
      ctx.http().delete(`/api/v1/classrooms/${id}/members/${id}`).set(alumno.auth),
      ctx.http().get(`/api/v1/classrooms/${id}/badges-summary`).set(alumno.auth),
      ctx.http().post(`/api/v1/activities/${id}/archive`).set(alumno.auth),
    ];
    for (const r of await Promise.all(calls)) {
      expect(r.status).toBe(403);
      expect(r.body.code).toBe('FORBIDDEN');
    }
  });

  it('profesor llama a endpoints de alumno -> 403', async () => {
    const prof = await registrar(ctx, 'PROFESOR');
    const id = randomUUID();
    for (const r of [
      await ctx.http().get('/api/v1/assignments/me').set(prof.auth),
      await ctx.http().get(`/api/v1/assignments/${id}/play`).set(prof.auth),
      await ctx.http().post('/api/v1/attempts').set(prof.auth).send({}),
      await ctx.http().post('/api/v1/classrooms/join').set(prof.auth).send({ joinCode: 'ABC234' }),
      await ctx.http().get('/api/v1/students/me/badges').set(prof.auth),
      await ctx.http().get('/api/v1/students/me/badges/all').set(prof.auth),
      await ctx.http().post(`/api/v1/assignments/${id}/practice`).set(prof.auth).send({ respuestas: [{ preguntaId: 'q1', opcionId: 1 }] }),
    ]) {
      expect(r.status).toBe(403);
    }
  });

  it('[7.1] profesor A consulta/modifica recursos del profesor B -> 404 (no se revela existencia)', async () => {
    const b = await escenario(ctx);
    const a = await registrar(ctx, 'PROFESOR');
    const cid = b.salon.id;
    const res = [
      await ctx.http().get(`/api/v1/classrooms/${cid}/members`).set(a.auth),
      await ctx.http().get(`/api/v1/classrooms/${cid}/progress`).set(a.auth),
      await ctx.http().get(`/api/v1/classrooms/${cid}/badges-summary`).set(a.auth),
      await ctx.http().post(`/api/v1/classrooms/${cid}/regenerate-code`).set(a.auth),
      await ctx.http().delete(`/api/v1/classrooms/${cid}/members/${b.student.id}`).set(a.auth),
      await ctx.http().get(`/api/v1/activities/${b.act.id}`).set(a.auth),
      await ctx.http().patch(`/api/v1/activities/${b.act.id}`).set(a.auth).send({ title: 'robado' }),
      await ctx.http().post(`/api/v1/activities/${b.act.id}/archive`).set(a.auth),
    ];
    for (const r of res) expect([403, 404]).toContain(r.status);
    expect(res.every((r) => r.status === 404)).toBe(true);
    // nada cambió
    const act = await ctx.prisma.teacherActivity.findUniqueOrThrow({ where: { id: b.act.id } });
    expect(act.title).toBe('Actividad de prueba');
    expect(act.archivedAt).toBeNull();
    expect(await ctx.prisma.classroomMember.count()).toBe(1);
  });

  it('profesor A no puede publicar su actividad en el salón de B ni la de B en su salón', async () => {
    const b = await escenario(ctx);
    const a = await registrar(ctx, 'PROFESOR');
    const aAct = await crearActividad(ctx, a);
    const aSalon = await crearSalon(ctx, a);
    const due = new Date(Date.now() + 86400000).toISOString();
    const r1 = await ctx.http().post('/api/v1/assignments').set(a.auth).send({ activityId: aAct.id, classroomId: b.salon.id, dueDate: due });
    const r2 = await ctx.http().post('/api/v1/assignments').set(a.auth).send({ activityId: b.act.id, classroomId: aSalon.id, dueDate: due });
    expect([r1.status, r2.status]).toEqual([404, 404]);
    await expect(publicar(ctx, a, aAct.id, aSalon.id)).resolves.toBeDefined();
  });

  it('un alumno no ve asignaciones de salones donde no es miembro (404)', async () => {
    const e = await escenario(ctx);
    const otro = await registrar(ctx, 'ESTUDIANTE');
    expect((await ctx.http().get(`/api/v1/assignments/${e.asg.id}/play`).set(otro.auth)).status).toBe(404);
    expect((await ctx.http().get('/api/v1/assignments/me').set(otro.auth)).body).toEqual([]);
  });

  it('UUID inválido en parámetros -> 400 (no 500)', async () => {
    const a = await registrar(ctx, 'PROFESOR');
    const r = await ctx.http().get('/api/v1/activities/no-es-uuid').set(a.auth);
    expect(r.status).toBe(400);
    expect(r.headers['content-type']).toContain('application/problem+json');
  });
});
