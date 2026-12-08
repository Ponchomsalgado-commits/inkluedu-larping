import { BadgesService } from '../src/badges/badges.service';
import { crearSalon, createTestApp, registrar, resetDb, TestCtx, unirse } from './helpers';

describe('Salones (e2e)', () => {
  let ctx: TestCtx;
  beforeAll(async () => (ctx = await createTestApp()));
  afterAll(() => ctx.app.close());
  beforeEach(() => resetDb(ctx.prisma, ctx.app.get(BadgesService)));

  it('crea GRUPO (código 6) e INDIVIDUAL (código 5) con alfabeto sin 0/O/1/I/L', async () => {
    const t = await registrar(ctx, 'PROFESOR');
    const g = await ctx.http().post('/api/v1/classrooms').set(t.auth).send({ name: 'Grupo A', type: 'GRUPO' });
    const i = await ctx.http().post('/api/v1/classrooms').set(t.auth).send({ name: 'Tutoría', type: 'INDIVIDUAL' });
    expect(g.status).toBe(201);
    expect(Object.keys(g.body).sort()).toEqual(['active', 'createdAt', 'id', 'joinCode', 'name', 'type']);
    expect(g.body.joinCode).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/);
    expect(i.body.joinCode).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{5}$/);
    expect(g.body.active).toBe(true);
    expect((await ctx.http().post('/api/v1/classrooms').set(t.auth).send({ name: 'x', type: 'OTRO' })).status).toBe(400);
  });

  it('mine: el profesor ve joinCode y memberCount; el alumno no ve joinCode', async () => {
    const t = await registrar(ctx, 'PROFESOR');
    const s = await registrar(ctx, 'ESTUDIANTE');
    const salon = await crearSalon(ctx, t);
    await crearSalon(ctx, await registrar(ctx, 'PROFESOR')); // de otro profesor
    await unirse(ctx, s, salon.joinCode);
    const prof = await ctx.http().get('/api/v1/classrooms/mine').set(t.auth);
    expect(prof.body).toHaveLength(1);
    expect(prof.body[0]).toEqual({ id: salon.id, name: 'Salón 1', type: 'GRUPO', joinCode: salon.joinCode, memberCount: 1, createdAt: expect.any(String) });
    const al = await ctx.http().get('/api/v1/classrooms/mine').set(s.auth);
    expect(al.body).toHaveLength(1);
    expect(al.body[0]).not.toHaveProperty('joinCode');
    expect(Object.keys(al.body[0]).sort()).toEqual(['createdAt', 'id', 'memberCount', 'name', 'type']);
  });

  it('join: 200 con {id,name,type}, idempotente, código inexistente -> 404, minúsculas aceptadas', async () => {
    const t = await registrar(ctx, 'PROFESOR');
    const s = await registrar(ctx, 'ESTUDIANTE');
    const salon = await crearSalon(ctx, t);
    const r1 = await unirse(ctx, s, salon.joinCode.toLowerCase());
    expect(r1.status).toBe(200);
    expect(r1.body).toEqual({ id: salon.id, name: 'Salón 1', type: 'GRUPO' });
    expect((await unirse(ctx, s, salon.joinCode)).status).toBe(200);
    expect(await ctx.prisma.classroomMember.count()).toBe(1);
    expect((await unirse(ctx, s, 'ZZZZZZ')).status).toBe(404);
    expect((await unirse(ctx, s, 'a b!')).status).toBe(400);
  });

  it('[7.1] dos alumnos se unen a la misma tutoría a la vez -> solo uno entra (varias rondas)', async () => {
    const t = await registrar(ctx, 'PROFESOR');
    for (let ronda = 0; ronda < 6; ronda++) {
      const salon = await crearSalon(ctx, t, 'INDIVIDUAL');
      const [a, b] = await Promise.all([registrar(ctx, 'ESTUDIANTE'), registrar(ctx, 'ESTUDIANTE')]);
      const [ra, rb] = await Promise.all([unirse(ctx, a, salon.joinCode), unirse(ctx, b, salon.joinCode)]);
      expect([ra.status, rb.status].sort()).toEqual([200, 409]);
      const perdedor = ra.status === 409 ? ra : rb;
      expect(perdedor.body.code).toBe('CLASSROOM_FULL');
      expect(await ctx.prisma.classroomMember.count({ where: { classroomId: salon.id } })).toBe(1);
    }
  });

  it('muchos alumnos concurrentes a una tutoría -> exactamente uno', async () => {
    const t = await registrar(ctx, 'PROFESOR');
    const salon = await crearSalon(ctx, t, 'INDIVIDUAL');
    const alumnos = await Promise.all(Array.from({ length: 8 }, () => registrar(ctx, 'ESTUDIANTE')));
    const res = await Promise.all(alumnos.map((a) => unirse(ctx, a, salon.joinCode)));
    expect(res.filter((r) => r.status === 200)).toHaveLength(1);
    expect(res.filter((r) => r.status === 409)).toHaveLength(7);
  });

  it('un GRUPO admite varios alumnos', async () => {
    const t = await registrar(ctx, 'PROFESOR');
    const salon = await crearSalon(ctx, t);
    const alumnos = await Promise.all(Array.from({ length: 4 }, () => registrar(ctx, 'ESTUDIANTE')));
    const res = await Promise.all(alumnos.map((a) => unirse(ctx, a, salon.joinCode)));
    expect(res.every((r) => r.status === 200)).toBe(true);
  });

  it('members: sin correo, solo studentId/name/lastName/avatarId/joinedAt', async () => {
    const t = await registrar(ctx, 'PROFESOR');
    const s = await registrar(ctx, 'ESTUDIANTE', 'Luisa');
    const salon = await crearSalon(ctx, t);
    await unirse(ctx, s, salon.joinCode);
    const res = await ctx.http().get(`/api/v1/classrooms/${salon.id}/members`).set(t.auth);
    expect(res.body).toEqual([{ studentId: s.id, name: 'Luisa', lastName: 'Apellido Prueba', avatarId: null, joinedAt: expect.any(String) }]);
    expect(JSON.stringify(res.body)).not.toContain('@');
  });

  it('regenerate-code invalida el código anterior y mantiene la longitud', async () => {
    const t = await registrar(ctx, 'PROFESOR');
    const s = await registrar(ctx, 'ESTUDIANTE');
    const salon = await crearSalon(ctx, t);
    const r = await ctx.http().post(`/api/v1/classrooms/${salon.id}/regenerate-code`).set(t.auth);
    expect(r.status).toBe(200);
    expect(Object.keys(r.body)).toEqual(['joinCode']);
    expect(r.body.joinCode).not.toBe(salon.joinCode);
    expect(r.body.joinCode).toHaveLength(6);
    expect((await unirse(ctx, s, salon.joinCode)).status).toBe(404);
    expect((await unirse(ctx, s, r.body.joinCode)).status).toBe(200);
  });

  it('remove member: 204, el alumno deja de verlo; luego 404', async () => {
    const t = await registrar(ctx, 'PROFESOR');
    const s = await registrar(ctx, 'ESTUDIANTE');
    const salon = await crearSalon(ctx, t);
    await unirse(ctx, s, salon.joinCode);
    expect((await ctx.http().delete(`/api/v1/classrooms/${salon.id}/members/${s.id}`).set(t.auth)).status).toBe(204);
    expect((await ctx.http().get('/api/v1/classrooms/mine').set(s.auth)).body).toEqual([]);
    expect((await ctx.http().delete(`/api/v1/classrooms/${salon.id}/members/${s.id}`).set(t.auth)).status).toBe(404);
    // tras quitar a un alumno de una tutoría, otro puede entrar
  });

  it('tutoría: tras quitar al alumno otro puede unirse', async () => {
    const t = await registrar(ctx, 'PROFESOR');
    const a = await registrar(ctx, 'ESTUDIANTE');
    const b = await registrar(ctx, 'ESTUDIANTE');
    const salon = await crearSalon(ctx, t, 'INDIVIDUAL');
    expect((await unirse(ctx, a, salon.joinCode)).status).toBe(200);
    expect((await unirse(ctx, b, salon.joinCode)).status).toBe(409);
    await ctx.http().delete(`/api/v1/classrooms/${salon.id}/members/${a.id}`).set(t.auth);
    expect((await unirse(ctx, b, salon.joinCode)).status).toBe(200);
  });

  it('CHECK de la base: tipo de salón inválido se rechaza', async () => {
    const t = await registrar(ctx, 'PROFESOR');
    await expect(ctx.prisma.classroom.create({ data: { teacherId: t.id, name: 'x', type: 'OTRO', joinCode: 'ABCDEF' } })).rejects.toThrow();
  });
});
