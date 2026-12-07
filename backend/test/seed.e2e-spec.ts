import { randomUUID } from 'node:crypto';
import { BadgesService } from '../src/badges/badges.service';
import { seedDemo } from '../src/seed';
import { createTestApp, registrar, resetDb, TestCtx, unirse } from './helpers';

describe('Seed sintético (e2e)', () => {
  let ctx: TestCtx;
  beforeAll(async () => (ctx = await createTestApp()));
  afterAll(() => ctx.app.close());
  beforeEach(() => resetDb(ctx.prisma, ctx.app.get(BadgesService)));

  it('crea 1 profesor, 2 alumnos, 1 salón, 2 actividades y 1 asignación; es idempotente', async () => {
    await seedDemo(ctx.prisma);
    await seedDemo(ctx.prisma);
    expect(await ctx.prisma.user.count()).toBe(3);
    expect(await ctx.prisma.classroom.count()).toBe(1);
    expect(await ctx.prisma.classroomMember.count()).toBe(2);
    expect(await ctx.prisma.teacherActivity.count()).toBe(2);
    expect(await ctx.prisma.assignment.count()).toBe(1);
  });

  it('se puede iniciar sesión con las cuentas demo y recorrer el flujo del alumno', async () => {
    await seedDemo(ctx.prisma);
    const login = (email: string) => ctx.http().post('/api/v1/auth/login').send({ email, password: 'Demo12345' });
    const profe = await login('profe@demo.test');
    expect(profe.status).toBe(200);
    const a1 = await login('alumno1@demo.test');
    expect(a1.status).toBe(200);
    const auth = { Authorization: `Bearer ${a1.body.accessToken}` };
    const bandeja = await ctx.http().get('/api/v1/assignments/me').set(auth);
    expect(bandeja.body).toHaveLength(1);
    const play = await ctx.http().get(`/api/v1/assignments/${bandeja.body[0].id}/play`).set(auth);
    expect(JSON.stringify(play.body)).not.toContain('correcta');
    expect(play.body.settings).toEqual({ letra: 24, espaciado: true });
    const r = await ctx.http().post('/api/v1/attempts').set(auth).send({
      id: randomUUID(), assignmentId: bandeja.body[0].id,
      respuestas: [{ preguntaId: 'q1', opcionId: 1 }, { preguntaId: 'q2', opcionId: 1 }, { preguntaId: 'q3', opcionId: 0 }],
    });
    expect(r.body).toMatchObject({ score: 3, total: 3 });
    const nuevo = await registrar(ctx, 'ESTUDIANTE');
    expect((await unirse(ctx, nuevo, 'DEMA42')).status).toBe(200);
  });
});
