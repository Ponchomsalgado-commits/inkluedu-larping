import { randomUUID } from 'node:crypto';
import { BadgesService } from '../src/badges/badges.service';
import { POSITIVE_BADGE_CODES, SEED_BADGES } from '../src/catalog/badge-catalog';
import {
  crearActividad, crearSalon, createTestApp, escenario, esperar, publicar, registrar, resetDb, respuestasCorrectas, TestCtx, unirse,
} from './helpers';

describe('Badges (e2e)', () => {
  let ctx: TestCtx;
  let badges: BadgesService;
  beforeAll(async () => {
    ctx = await createTestApp();
    badges = ctx.app.get(BadgesService);
  });
  afterAll(() => ctx.app.close());
  beforeEach(() => resetDb(ctx.prisma, badges));

  const enviar = (s: { auth: object }, assignmentId: string, opcion = 1) =>
    ctx.http().post('/api/v1/attempts').set(s.auth as any).send({ id: randomUUID(), assignmentId, respuestas: respuestasCorrectas(3, opcion) });
  const mias = (s: { auth: object }) => ctx.http().get('/api/v1/students/me/badges').set(s.auth as any);

  it('catálogo: solo badges positivas del contrato', async () => {
    const rows = await ctx.prisma.badge.findMany();
    const codes = rows.map((b) => b.code).sort();
    expect(codes).toEqual([...POSITIVE_BADGE_CODES].sort());
    // los umbrales guardados son los del catálogo (el seed los sincroniza)
    for (const b of rows) expect(b.thresholds).toEqual(SEED_BADGES.find((s) => s.code === b.code)!.thresholds);
  });

  it('tras el primer intento (asíncrono) se otorga PRIMER_PASO y CONSTANCIA (mismo día), con la forma del contrato', async () => {
    const e = await escenario(ctx);
    // Al unirse al salón ya tiene BIENVENIDO; todavía no hay ninguna de entregas.
    expect((await mias(e.student)).body.map((x: any) => x.code)).toEqual(['BIENVENIDO']);
    expect((await enviar(e.student, e.asg.id)).status).toBe(201);
    const lista = await esperar(async () => {
      const r = (await mias(e.student)).body;
      return r.some((b: any) => b.code === 'CONSTANCIA') ? r : false;
    });
    const codes = lista.map((b: any) => b.code);
    // Además de estas dos puede caer alguna que depende de la hora o el día en que corre la prueba.
    expect(codes).toEqual(expect.arrayContaining(['CONSTANCIA', 'PRIMER_PASO', 'BIENVENIDO']));
    expect(Object.keys(lista[0]).sort()).toEqual(['awardedAt', 'code', 'description', 'level', 'maxLevel', 'name', 'streakCount']);
    expect(lista.find((b: any) => b.code === 'PRIMER_PASO')).toMatchObject({ level: 1, maxLevel: 1 });
    // Ningún texto deja marcadores de plantilla sin rellenar ({n}, {singular|plural}).
    for (const b of lista) expect(`${b.name} ${b.description}`).not.toMatch(/[{}]/);
    expect(lista.find((b: any) => b.code === 'PRIMER_PASO').streakCount).toBe(1);
  });

  it('una nota baja (0 aciertos) también recibe PRIMER_PASO: no hay badges negativas ni dependen del puntaje', async () => {
    const e = await escenario(ctx);
    await enviar(e.student, e.asg.id, 0);
    const lista = await esperar(async () => {
      const r = (await mias(e.student)).body;
      return r.some((x: any) => x.code === 'PRIMER_PASO') ? r : false;
    });
    expect(lista.map((b: any) => b.code)).toContain('PRIMER_PASO');
  });

  it('un fallo en las reglas NUNCA afecta la respuesta al alumno', async () => {
    const e = await escenario(ctx);
    const original = badges.rules;
    badges.rules = [{ code: 'PRIMER_PASO', thresholds: [1], value: () => { throw new Error('boom'); } }];
    try {
      const r = await enviar(e.student, e.asg.id);
      expect(r.status).toBe(201);
      await badges.whenIdle();
      // BIENVENIDO ya se había ganado al unirse; la regla rota no otorga nada nuevo.
      expect(await ctx.prisma.studentBadge.count({ where: { badge: { code: { not: 'BIENVENIDO' } } } })).toBe(0);
    } finally {
      badges.rules = original;
    }
  });

  it('una regla nueva se registra en la lista sin tocar el código de intentos', async () => {
    const e = await escenario(ctx);
    const original = badges.rules;
    badges.rules = [...original, { code: 'EXPLORADOR', thresholds: [1], value: () => 1 }];
    try {
      await enviar(e.student, e.asg.id);
      await badges.whenIdle();
      expect((await mias(e.student)).body.map((b: any) => b.code)).toContain('EXPLORADOR');
    } finally {
      badges.rules = original;
    }
  });

  it('[M-25] zona horaria México: entrega a las 19:00 locales (01:00 UTC del día siguiente) cuenta como el mismo día', async () => {
    const e = await escenario(ctx);
    // Publicada 5-dic 10:00 hora de México (16:00Z); entregada 5-dic 19:00 México = 6-dic 01:00Z.
    await ctx.prisma.assignment.update({ where: { id: e.asg.id }, data: { createdAt: new Date('2026-12-05T16:00:00Z') } });
    const att = await ctx.prisma.attempt.create({
      data: { id: randomUUID(), assignmentId: e.asg.id, studentId: e.student.id, score: 3, total: 3, submittedAt: new Date('2026-12-06T01:00:00Z') },
    });
    expect(att.id).toBeDefined();
    await badges.evaluarReglas(e.student.id);
    const codes = (await mias(e.student)).body.map((b: any) => b.code);
    expect(codes).toContain('CONSTANCIA'); // en UTC serían días distintos
  });

  it('[M-25] entrega al día siguiente (hora de México) NO es CONSTANCIA', async () => {
    const e = await escenario(ctx);
    await ctx.prisma.assignment.update({ where: { id: e.asg.id }, data: { createdAt: new Date('2026-12-05T16:00:00Z') } });
    await ctx.prisma.attempt.create({
      data: { id: randomUUID(), assignmentId: e.asg.id, studentId: e.student.id, score: 3, total: 3, submittedAt: new Date('2026-12-06T07:00:00Z') }, // 6-dic 01:00 México
    });
    await badges.evaluarReglas(e.student.id);
    const codes = (await mias(e.student)).body.map((b: any) => b.code);
    expect(codes).toContain('PRIMER_PASO');
    expect(codes).not.toContain('CONSTANCIA');
  });

  it('RACHA_SEMANAL: actividades en semanas consecutivas y streakCount se actualiza', async () => {
    const t = await registrar(ctx, 'PROFESOR');
    const s = await registrar(ctx, 'ESTUDIANTE');
    const salon = await crearSalon(ctx, t);
    await unirse(ctx, s, salon.joinCode);
    const asgs = [];
    for (let i = 0; i < 3; i++) asgs.push(await publicar(ctx, t, (await crearActividad(ctx, t)).id, salon.id));
    const fechas = ['2026-11-18T18:00:00Z', '2026-11-25T18:00:00Z', '2026-12-02T18:00:00Z']; // 3 miércoles seguidos
    for (let i = 0; i < 3; i++) {
      await ctx.prisma.attempt.create({ data: { id: randomUUID(), assignmentId: asgs[i].id, studentId: s.id, score: 3, total: 3, submittedAt: new Date(fechas[i]) } });
      await badges.evaluarReglas(s.id);
    }
    const racha = (await mias(s)).body.find((b: any) => b.code === 'RACHA_SEMANAL');
    expect(racha).toBeDefined();
    expect(racha.streakCount).toBe(3);
  });

  it('EXPLORADOR: solo si abrió todo el material antes de entregar (material-viewed)', async () => {
    const t = await registrar(ctx, 'PROFESOR');
    const s = await registrar(ctx, 'ESTUDIANTE');
    const salon = await crearSalon(ctx, t);
    await unirse(ctx, s, salon.joinCode);
    const k1 = (await ctx.http().post('/api/v1/media/upload').set(t.auth).attach('file', Buffer.from('%PDF-1.4 a'), 'a.pdf')).body.key;
    const k2 = (await ctx.http().post('/api/v1/media/upload').set(t.auth).attach('file', Buffer.from('%PDF-1.4 b'), 'b.pdf')).body.key;
    const act = await crearActividad(ctx, t, { mediaKeys: [k1, k2] });
    const asg = await publicar(ctx, t, act.id, salon.id);
    expect((await ctx.http().post(`/api/v1/assignments/${asg.id}/material-viewed`).set(s.auth).send({ key: 'otra.pdf' })).status).toBe(400);
    expect((await ctx.http().post(`/api/v1/assignments/${asg.id}/material-viewed`).set(s.auth).send({ key: k1 })).status).toBe(204);
    expect((await ctx.http().post(`/api/v1/assignments/${asg.id}/material-viewed`).set(s.auth).send({ key: k1 })).status).toBe(204); // idempotente
    expect((await ctx.http().post(`/api/v1/assignments/${asg.id}/material-viewed`).set(s.auth).send({ key: k2 })).status).toBe(204);
    await enviar(s, asg.id);
    await badges.whenIdle();
    expect((await mias(s)).body.map((b: any) => b.code)).toContain('EXPLORADOR');
  });

  it('EXPLORADOR no se otorga si falta material por abrir', async () => {
    const t = await registrar(ctx, 'PROFESOR');
    const s = await registrar(ctx, 'ESTUDIANTE');
    const salon = await crearSalon(ctx, t);
    await unirse(ctx, s, salon.joinCode);
    const k1 = (await ctx.http().post('/api/v1/media/upload').set(t.auth).attach('file', Buffer.from('%PDF-1.4 a'), 'a.pdf')).body.key;
    const act = await crearActividad(ctx, t, { mediaKeys: [k1] });
    const asg = await publicar(ctx, t, act.id, salon.id);
    await enviar(s, asg.id);
    await badges.whenIdle();
    expect((await mias(s)).body.map((b: any) => b.code)).not.toContain('EXPLORADOR');
  });

  it('badges-summary: solo conteos por badge, orden fijo, sin alumnos ni rankings', async () => {
    const e = await escenario(ctx);
    const otro = await registrar(ctx, 'ESTUDIANTE');
    await unirse(ctx, otro, e.salon.joinCode);
    await enviar(e.student, e.asg.id);
    await enviar(otro, e.asg.id, 0);
    await badges.whenIdle();
    const res = await ctx.http().get(`/api/v1/classrooms/${e.salon.id}/badges-summary`).set(e.teacher.auth);
    expect(res.status).toBe(200);
    expect(res.body.map((x: any) => x.code)).toEqual([...POSITIVE_BADGE_CODES].sort());
    for (const x of res.body) expect(Object.keys(x).sort()).toEqual(['code', 'count', 'name']);
    const cuenta = (code: string) => res.body.find((x: any) => x.code === code).count;
    expect(cuenta('CONSTANCIA')).toBe(2);
    expect(cuenta('PRIMER_PASO')).toBe(2);
    expect(cuenta('EXPLORADOR')).toBe(0);
    expect(cuenta('RACHA_SEMANAL')).toBe(0);
    expect(JSON.stringify(res.body)).not.toContain(e.student.id);
  });
});
