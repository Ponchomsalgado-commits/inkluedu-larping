import { randomUUID } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { BadgesService } from '../src/badges/badges.service';
import { SEED_BADGES } from '../src/catalog/badge-catalog';
import { seedCatalog } from '../src/catalog/catalog';
import {
  crearActividad, crearSalon, createTestApp, escenario, publicar, registrar, resetDb, respuestasCorrectas, TestCtx, unirse,
} from './helpers';

const API = '/api/v1';

describe('Insignias con niveles y modo práctica (e2e)', () => {
  let ctx: TestCtx;
  let badges: BadgesService;
  beforeAll(async () => {
    // Una foto de catálogo disponible (PNG de 1x1) para poder guardar el avatar en la prueba de CARA_NUEVA.
    const assets = mkdtempSync(join(tmpdir(), 'inklu-niveles-'));
    mkdirSync(join(assets, 'avatares'));
    writeFileSync(join(assets, 'avatares', 'avatar-01.png'), Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64'));
    ctx = await createTestApp(undefined, { PERFIL_ASSETS_DIR: assets, PERFIL_AVATARES: '20', PERFIL_BANNERS: '10' });
    badges = ctx.app.get(BadgesService);
  });
  afterAll(() => ctx.app.close());
  beforeEach(() => resetDb(ctx.prisma, badges));

  const entregar = (s: { auth: object }, assignmentId: string, opcion = 1) =>
    ctx.http().post(`${API}/attempts`).set(s.auth as any).send({ id: randomUUID(), assignmentId, respuestas: respuestasCorrectas(3, opcion) });
  const practicar = (s: { auth: object }, assignmentId: string, body: unknown) =>
    ctx.http().post(`${API}/assignments/${assignmentId}/practice`).set(s.auth as any).send(body as object);
  const mias = async (s: { auth: object }) => (await ctx.http().get(`${API}/students/me/badges`).set(s.auth as any)).body as any[];
  const todas = async (s: { auth: object }) => (await ctx.http().get(`${API}/students/me/badges/all`).set(s.auth as any)).body as any[];

  describe('POST /assignments/:id/practice', () => {
    /** Respuestas de las 3 preguntas del escenario: las primeras `k` correctas (opción 1) y el resto no (opción 0). */
    const resp = (k: number) => ({
      respuestas: [1, 2, 3].map((n) => ({ preguntaId: `q${n}`, opcionId: n <= k ? 1 : 0 })),
    });

    it('409 si el alumno todavía no entregó la actividad real', async () => {
      const e = await escenario(ctx);
      const r = await practicar(e.student, e.asg.id, resp(2));
      expect(r.status).toBe(409);
      expect(r.body.code).toBe('PRACTICE_NOT_AVAILABLE');
      expect(await ctx.prisma.practiceResult.count()).toBe(0);
    });

    it('400 con cuerpo inválido: vacío, incompleto, repetido, pregunta u opción desconocida, tipos incorrectos', async () => {
      const e = await escenario(ctx);
      await entregar(e.student, e.asg.id);
      for (const body of [
        {},
        { respuestas: [] },
        { respuestas: 'x' },
        { respuestas: [{ preguntaId: 'q1', opcionId: 1 }] }, // faltan preguntas
        { respuestas: [{ preguntaId: 'q1', opcionId: 1 }, { preguntaId: 'q1', opcionId: 1 }, { preguntaId: 'q2', opcionId: 1 }] },
        { respuestas: [{ preguntaId: 'q1', opcionId: 1 }, { preguntaId: 'q2', opcionId: 1 }, { preguntaId: 'q9', opcionId: 1 }] },
        { respuestas: [{ preguntaId: 'q1', opcionId: 1 }, { preguntaId: 'q2', opcionId: 1 }, { preguntaId: 'q3', opcionId: 99 }] },
        { respuestas: [{ preguntaId: 'q1', opcionId: -1 }, { preguntaId: 'q2', opcionId: 1 }, { preguntaId: 'q3', opcionId: 1 }] },
        { respuestas: [{ preguntaId: 'q1', opcionId: '1' }, { preguntaId: 'q2', opcionId: 1 }, { preguntaId: 'q3', opcionId: 1 }] },
        { score: 3, total: 3 }, // el cliente no manda la nota: la calcula el servidor
        { respuestas: Array.from({ length: 51 }, () => ({ preguntaId: 'q1', opcionId: 1 })) },
      ]) {
        expect([JSON.stringify(body).slice(0, 60), (await practicar(e.student, e.asg.id, body)).status]).toEqual([
          JSON.stringify(body).slice(0, 60),
          400,
        ]);
      }
      expect(await ctx.prisma.practiceResult.count()).toBe(0);
    });

    it('204 y guarda solo el mejor resultado, calificado por el servidor (uno peor o igual no lo reemplaza)', async () => {
      const e = await escenario(ctx);
      await entregar(e.student, e.asg.id);
      const guardado = () => ctx.prisma.practiceResult.findMany({ where: { studentId: e.student.id } });
      expect((await practicar(e.student, e.asg.id, resp(1))).status).toBe(204);
      expect((await guardado())[0]).toMatchObject({ score: 1, total: 3 });
      expect((await practicar(e.student, e.asg.id, resp(3))).status).toBe(204);
      expect((await guardado())[0]).toMatchObject({ score: 3, total: 3 });
      // peor: no reemplaza, pero responde 204 igual (el alumno no necesita saberlo)
      expect((await practicar(e.student, e.asg.id, resp(0))).status).toBe(204);
      expect((await practicar(e.student, e.asg.id, resp(2))).status).toBe(204);
      expect(await guardado()).toHaveLength(1);
      expect((await guardado())[0]).toMatchObject({ score: 3, total: 3 });
    });

    it('prácticas simultáneas nunca dejan un resultado peor que el mejor', async () => {
      const e = await escenario(ctx);
      await entregar(e.student, e.asg.id);
      await Promise.all([0, 1, 2, 3, 2, 1, 3, 0].map((k) => practicar(e.student, e.asg.id, resp(k))));
      const [fila] = await ctx.prisma.practiceResult.findMany({ where: { studentId: e.student.id } });
      expect(fila).toMatchObject({ score: 3, total: 3 });
    });

    it('un profesor recibe 403; sin token 401; id inválido 400; alumno ajeno al salón 404', async () => {
      const e = await escenario(ctx);
      await entregar(e.student, e.asg.id);
      expect((await practicar(e.teacher, e.asg.id, resp(1))).status).toBe(403);
      expect((await ctx.http().post(`${API}/assignments/${e.asg.id}/practice`).send(resp(1))).status).toBe(401);
      expect((await practicar(e.student, 'no-es-uuid', resp(1))).status).toBe(400);
      const ajeno = await registrar(ctx, 'ESTUDIANTE');
      expect((await practicar(ajeno, e.asg.id, resp(1))).status).toBe(404);
      expect((await practicar(e.student, randomUUID(), resp(1))).status).toBe(404);
    });

    it('no crea intentos ni respuestas y no aparece en progress ni members del profesor', async () => {
      const e = await escenario(ctx);
      await entregar(e.student, e.asg.id, 0);
      const intentos = await ctx.prisma.attempt.count();
      const respuestas = await ctx.prisma.attemptAnswer.count();
      await practicar(e.student, e.asg.id, resp(3));
      expect(await ctx.prisma.attempt.count()).toBe(intentos);
      expect(await ctx.prisma.attemptAnswer.count()).toBe(respuestas);
      const progreso = await ctx.http().get(`${API}/classrooms/${e.salon.id}/progress`).set(e.teacher.auth);
      const miembros = await ctx.http().get(`${API}/classrooms/${e.salon.id}/members`).set(e.teacher.auth);
      for (const r of [progreso, miembros]) {
        expect(r.status).toBe(200);
        expect(JSON.stringify(r.body)).not.toMatch(/practic/i);
      }
      // la nota real sigue siendo la de la entrega (0 aciertos), no la de la práctica
      expect(JSON.stringify(progreso.body)).toContain('"score":0');
    });

    it('SUPERACION: se gana cuando la práctica supera la entrega real y no con una práctica peor', async () => {
      const e = await escenario(ctx);
      await entregar(e.student, e.asg.id, 0); // 0 de 3
      await practicar(e.student, e.asg.id, resp(0));
      await badges.whenIdle();
      expect((await mias(e.student)).map((b) => b.code)).not.toContain('SUPERACION');
      await practicar(e.student, e.asg.id, resp(2));
      await badges.whenIdle();
      expect((await mias(e.student)).find((b) => b.code === 'SUPERACION')).toMatchObject({ level: 1, maxLevel: 4 });
    });

    it('al borrar la asignación, la práctica se borra en cascada', async () => {
      const e = await escenario(ctx);
      await entregar(e.student, e.asg.id);
      await practicar(e.student, e.asg.id, resp(1));
      await ctx.prisma.attempt.deleteMany({ where: { assignmentId: e.asg.id } }); // los intentos no se borran en cascada
      await ctx.prisma.assignment.delete({ where: { id: e.asg.id } });
      expect(await ctx.prisma.practiceResult.count()).toBe(0);
    });
  });

  describe('niveles', () => {
    /** Crea `n` asignaciones y una entrega directa por cada una (una por día, fechas dadas). */
    async function entregasDirectas(e: Awaited<ReturnType<typeof escenario>>, fechas: string[]) {
      for (const f of fechas) {
        const asg = await publicar(ctx, e.teacher, (await crearActividad(ctx, e.teacher)).id, e.salon.id);
        await ctx.prisma.attempt.create({
          data: { id: randomUUID(), assignmentId: asg.id, studentId: e.student.id, score: 3, total: 3, submittedAt: new Date(f) },
        });
      }
    }
    const dias = (n: number, desde = '2026-03-01T18:00:00Z') =>
      Array.from({ length: n }, (_, i) => new Date(new Date(desde).getTime() + i * 86_400_000).toISOString());
    const fila = (code: string) =>
      ctx.prisma.studentBadge.findFirst({ where: { badge: { code } }, include: { badge: true } });

    it('sube dos niveles de golpe en una sola evaluación (de ninguno a nivel 2)', async () => {
      const e = await escenario(ctx);
      await entregasDirectas(e, dias(10)); // APRENDIZ: 3 / 10 / 25...
      await badges.evaluarReglas(e.student.id);
      expect(await fila('APRENDIZ')).toMatchObject({ level: 2, streakCount: 10 });
      const api = (await todas(e.student)).find((b) => b.code === 'APRENDIZ');
      expect(api).toMatchObject({ earned: true, level: 2, maxLevel: 5, nextTarget: 25 });
    });

    it('el nivel NUNCA baja: ni al romperse la racha ni al borrar entregas', async () => {
      const e = await escenario(ctx);
      // 3 semanas seguidas: RACHA_SEMANAL nivel 1 (umbral 2) con contador 3.
      await entregasDirectas(e, ['2026-11-18T18:00:00Z', '2026-11-25T18:00:00Z', '2026-12-02T18:00:00Z']);
      await badges.evaluarReglas(e.student.id);
      expect(await fila('RACHA_SEMANAL')).toMatchObject({ level: 1, streakCount: 3 });
      // Una entrega meses después: la racha vuelve a 1 pero conserva su nivel.
      await entregasDirectas(e, ['2027-03-10T18:00:00Z']);
      await badges.evaluarReglas(e.student.id);
      const rota = await fila('RACHA_SEMANAL');
      expect(rota!.level).toBe(1);
      const conServicio = (await todas(e.student)).find((b) => b.code === 'RACHA_SEMANAL');
      expect(conServicio).toMatchObject({ earned: true, level: 1 });
      // Borrar todas las entregas tampoco quita nada.
      await ctx.prisma.attempt.deleteMany({ where: { studentId: e.student.id } });
      await badges.evaluarReglas(e.student.id);
      expect((await fila('RACHA_SEMANAL'))!.level).toBe(1);
      expect(await fila('PRIMER_PASO')).not.toBeNull();
    });

    it('un nivel guardado mayor que el calculado no se rebaja (GREATEST)', async () => {
      const e = await escenario(ctx);
      await entregasDirectas(e, dias(3));
      await badges.evaluarReglas(e.student.id);
      await ctx.prisma.studentBadge.updateMany({ where: { studentId: e.student.id, badge: { code: 'APRENDIZ' } }, data: { level: 4 } });
      await badges.evaluarReglas(e.student.id);
      expect((await fila('APRENDIZ'))!.level).toBe(4);
    });

    it('reevaluar sin cambios es idempotente: mismas filas, misma fecha de otorgada, mismo nivel', async () => {
      const e = await escenario(ctx);
      await entregasDirectas(e, dias(5));
      await badges.evaluarReglas(e.student.id);
      const antes = await ctx.prisma.studentBadge.findMany({ where: { studentId: e.student.id }, orderBy: { badgeId: 'asc' } });
      await badges.evaluarReglas(e.student.id);
      await badges.evaluarReglas(e.student.id);
      const despues = await ctx.prisma.studentBadge.findMany({ where: { studentId: e.student.id }, orderBy: { badgeId: 'asc' } });
      expect(despues).toEqual(antes);
      expect(antes.length).toBeGreaterThan(0);
    });

    it('evaluaciones simultáneas del mismo alumno no duplican ni pierden niveles', async () => {
      const e = await escenario(ctx);
      await entregasDirectas(e, dias(10));
      await Promise.all(Array.from({ length: 8 }, () => badges.evaluarReglas(e.student.id)));
      const filas = await ctx.prisma.studentBadge.findMany({ where: { studentId: e.student.id }, include: { badge: true } });
      const codigos = filas.map((f) => f.badge.code);
      expect(new Set(codigos).size).toBe(codigos.length);
      expect(filas.find((f) => f.badge.code === 'APRENDIZ')).toMatchObject({ level: 2, streakCount: 10 });
    });

    it('los eventos simultáneos (entrega + perfil + material) se funden y terminan bien', async () => {
      const e = await escenario(ctx);
      await Promise.all([
        entregar(e.student, e.asg.id),
        ctx.http().put(`${API}/profile/me`).set(e.student.auth).send({}),
        ctx.http().put(`${API}/profile/me`).set(e.student.auth).send({}),
      ]);
      await badges.whenIdle();
      const codes = (await mias(e.student)).map((b) => b.code);
      expect(codes).toEqual(expect.arrayContaining(['PRIMER_PASO', 'BIENVENIDO']));
      expect(new Set(codes).size).toBe(codes.length);
    });

    it('el catálogo sin entregas: todas sin ganar, level 0 y nextTarget = primer umbral', async () => {
      const e = await escenario(ctx);
      const lista = await todas(e.student);
      expect(lista).toHaveLength(SEED_BADGES.length);
      for (const b of lista.filter((x) => x.code !== 'BIENVENIDO')) {
        const def = SEED_BADGES.find((s) => s.code === b.code)!;
        expect(b).toMatchObject({ level: 0, maxLevel: def.thresholds.length, nextTarget: def.thresholds[0] });
      }
    });

    it('seed corrido dos veces no duplica ni borra insignias ganadas', async () => {
      const e = await escenario(ctx);
      await entregar(e.student, e.asg.id);
      await badges.whenIdle();
      const antes = await ctx.prisma.studentBadge.count();
      const catalogoAntes = await ctx.prisma.badge.count();
      await seedCatalog(ctx.prisma);
      await seedCatalog(ctx.prisma);
      expect(await ctx.prisma.badge.count()).toBe(catalogoAntes);
      expect(await ctx.prisma.studentBadge.count()).toBe(antes);
    });

    it('migración: el backfill deja el nivel según streak_count y no crea filas', async () => {
      const e = await escenario(ctx);
      const id = (code: string) => ctx.prisma.badge.findUniqueOrThrow({ where: { code } }).then((b) => b.id);
      const casos: [string, number, number][] = [
        ['CONSTANCIA', 7, 2], ['CONSTANCIA', 40, 5], ['RACHA_SEMANAL', 1, 1], ['RACHA_SEMANAL', 8, 3], ['EXPLORADOR', 15, 3], ['PRIMER_PASO', 1, 1],
      ];
      // Un alumno por caso, para no chocar con la llave (alumno, insignia).
      const filas: { studentId: string; code: string; esperado: number }[] = [];
      for (const [code, streak, esperado] of casos) {
        const s = await registrar(ctx, 'ESTUDIANTE');
        await ctx.prisma.studentBadge.create({ data: { studentId: s.id, badgeId: await id(code), streakCount: streak, level: 1 } });
        filas.push({ studentId: s.id, code, esperado });
      }
      const sql = readFileSync(join(__dirname, '../prisma/migrations/20261222000000_insignias_niveles/migration.sql'), 'utf8');
      const update = sql.match(/UPDATE "student_badges"[\s\S]*?;/)![0];
      const total = await ctx.prisma.studentBadge.count();
      await ctx.prisma.$executeRawUnsafe(update);
      expect(await ctx.prisma.studentBadge.count()).toBe(total);
      for (const f of filas) {
        const r = await ctx.prisma.studentBadge.findFirstOrThrow({ where: { studentId: f.studentId, badge: { code: f.code } } });
        expect([f.code, r.level]).toEqual([f.code, f.esperado]);
      }
      expect(e.student.id).toBeDefined();
    });
  });

  describe('eventos que disparan la evaluación', () => {
    it('unirse a un salón da BIENVENIDO; guardar perfil da CARA_NUEVA; cambiar contraseña da CONTRASENA_RENOVADA', async () => {
      const t = await registrar(ctx, 'PROFESOR');
      const s = await registrar(ctx, 'ESTUDIANTE');
      const salon = await crearSalon(ctx, t);
      await unirse(ctx, s, salon.joinCode);
      await badges.whenIdle();
      expect((await mias(s)).map((b) => b.code)).toContain('BIENVENIDO');

      const catalogo = await ctx.http().get(`${API}/profile/catalog`).set(s.auth);
      const avatar = catalogo.body.avatars.find((a: any) => a.available).id;
      expect((await ctx.http().put(`${API}/profile/me`).set(s.auth).send({ avatarId: avatar })).status).toBe(200);
      await badges.whenIdle();
      expect((await mias(s)).map((b) => b.code)).toContain('CARA_NUEVA');

      const cambio = await ctx.http().post(`${API}/auth/password`).set(s.auth).send({ currentPassword: 'Password123', newPassword: 'OtraClave456' });
      expect(cambio.status).toBeLessThan(300);
      await badges.whenIdle();
      expect((await mias(s)).map((b) => b.code)).toContain('CONTRASENA_RENOVADA');
    });

    it('abrir material da ESTRENO_MATERIAL', async () => {
      const t = await registrar(ctx, 'PROFESOR');
      const s = await registrar(ctx, 'ESTUDIANTE');
      const salon = await crearSalon(ctx, t);
      await unirse(ctx, s, salon.joinCode);
      const k = (await ctx.http().post(`${API}/media/upload`).set(t.auth).attach('file', Buffer.from('%PDF-1.4 a'), 'a.pdf')).body.key;
      const asg = await publicar(ctx, t, (await crearActividad(ctx, t, { mediaKeys: [k] })).id, salon.id);
      await ctx.http().post(`${API}/assignments/${asg.id}/material-viewed`).set(s.auth).send({ key: k });
      await badges.whenIdle();
      expect((await mias(s)).map((b) => b.code)).toContain('ESTRENO_MATERIAL');
    });

    it('un profesor no puede editar el perfil (403) y no genera insignias', async () => {
      const t = await registrar(ctx, 'PROFESOR');
      expect((await ctx.http().put(`${API}/profile/me`).set(t.auth).send({})).status).toBe(403);
      await badges.whenIdle();
      expect(await ctx.prisma.studentBadge.count()).toBe(0);
    });
  });
});
