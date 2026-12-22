import { BadgesService } from '../src/badges/badges.service';
import { randomUUID } from 'node:crypto';
import {
  contenido, crearActividad, crearSalon, createTestApp, escenario, publicar, registrar, resetDb, respuestasCorrectas, TestCtx, unirse,
} from './helpers';

describe('Asignaciones e intentos (e2e)', () => {
  let ctx: TestCtx;
  beforeAll(async () => (ctx = await createTestApp()));
  afterAll(() => ctx.app.close());
  beforeEach(() => resetDb(ctx.prisma, ctx.app.get(BadgesService)));

  const enviar = (s: { auth: object }, body: object) => ctx.http().post('/api/v1/attempts').set(s.auth as any).send(body);
  const play = (s: { auth: object }, id: string) => ctx.http().get(`/api/v1/assignments/${id}/play`).set(s.auth as any);

  describe('publicar y snapshot', () => {
    it('POST /assignments crea el snapshot con type/skin, instrucciones y ajustes (M-12, M-13)', async () => {
      const t = await registrar(ctx, 'PROFESOR');
      const salon = await crearSalon(ctx, t);
      const act = await crearActividad(ctx, t, { title: 'Animales', instructions: 'Toca la correcta', settings: { letra: 32, espaciado: true } });
      const asg = await publicar(ctx, t, act.id, salon.id);
      const row = await ctx.prisma.assignment.findUniqueOrThrow({ where: { id: asg.id } });
      expect(row).toMatchObject({ title: 'Animales', templateType: 'seleccionar_objetivo', templateSkin: 'rana_nenufar', instructions: 'Toca la correcta', allowLate: true });
      expect(row.settingsSnapshot).toEqual({ letra: 32, espaciado: true });
      expect((row.contentSnapshot as any).preguntas).toHaveLength(3);
    });

    it('editar o archivar la actividad después NO altera lo publicado', async () => {
      const e = await escenario(ctx);
      await ctx.http().patch(`/api/v1/activities/${e.act.id}`).set(e.teacher.auth).send({ title: 'Cambiado', instructions: 'otra', contentJson: contenido(5), settings: { letra: 40 } });
      await ctx.http().post(`/api/v1/activities/${e.act.id}/archive`).set(e.teacher.auth);
      const p = await play(e.student, e.asg.id);
      expect(p.body.title).toBe('Actividad de prueba');
      expect(p.body.contentSnapshot.preguntas).toHaveLength(3);
      expect(p.body.instructions).toBeNull();
      expect(p.body.settings).toEqual({ letra: 20, espaciado: false });
      // y no se puede publicar una archivada
      const again = await ctx.http().post('/api/v1/assignments').set(e.teacher.auth).send({ activityId: e.act.id, classroomId: e.salon.id, dueDate: new Date().toISOString() });
      expect(again.status).toBe(409);
    });

    it('validaciones del DTO: dueDate inválido y ids no UUID -> 400', async () => {
      const t = await registrar(ctx, 'PROFESOR');
      const r = await ctx.http().post('/api/v1/assignments').set(t.auth).send({ activityId: 'x', classroomId: 'y', dueDate: 'mañana' });
      expect(r.status).toBe(400);
      expect(r.body.errors.map((x: any) => x.field).sort()).toEqual(['/activityId', '/classroomId', '/dueDate']);
    });
  });

  describe('[#15] editar lo ya publicado', () => {
    const PDF = Buffer.from('%PDF-1.4\n%prueba\n');
    const subir = (t: { auth: object }, name: string) =>
      ctx.http().post('/api/v1/media/upload').set(t.auth as any).attach('file', PDF, name);

    it('PATCH /assignments/:id cambia fecha, material e instrucciones y marca editedAt para el alumno', async () => {
      const e = await escenario(ctx);
      const antes = await ctx.http().get('/api/v1/assignments/me').set(e.student.auth);
      expect(antes.body[0].editedAt).toBeNull();
      const det = await ctx.http().get(`/api/v1/assignments/${e.asg.id}`).set(e.teacher.auth);
      expect(det.status).toBe(200);
      expect(det.body).toMatchObject({ id: e.asg.id, classroomId: e.salon.id, templateType: 'seleccionar_objetivo', mediaKeys: [], media: [], editedAt: null });

      const up = await subir(e.teacher, 'nueva.pdf');
      const nueva = new Date(Date.now() + 3 * 86400000);
      nueva.setMinutes(30, 0, 0);
      const r = await ctx.http().patch(`/api/v1/assignments/${e.asg.id}`).set(e.teacher.auth)
        .send({ dueDate: nueva.toISOString(), allowLate: false, mediaKeys: [up.body.key], instructions: '  Lee la guía  ' });
      expect(r.status).toBe(200);
      expect(r.body).toMatchObject({ dueDate: nueva.toISOString(), allowLate: false, mediaKeys: [up.body.key], instructions: 'Lee la guía' });
      expect(r.body.media.map((m: any) => m.name)).toEqual(['nueva.pdf']);
      expect(r.body.editedAt).not.toBeNull();

      const me = await ctx.http().get('/api/v1/assignments/me').set(e.student.auth);
      expect(me.body[0]).toMatchObject({ dueDate: nueva.toISOString(), editedAt: r.body.editedAt, hasMaterial: true });
      const p = await play(e.student, e.asg.id);
      expect(p.body).toMatchObject({ editedAt: r.body.editedAt, instructions: 'Lee la guía' });
      expect(p.body.media.map((m: any) => m.name)).toEqual(['nueva.pdf']);
      // El contenido del minijuego no cambia.
      expect(p.body.contentSnapshot.preguntas).toHaveLength(3);
      const ov = await ctx.http().get(`/api/v1/classrooms/${e.salon.id}/overview`).set(e.student.auth);
      expect(ov.body.assignments[0].editedAt).toBe(r.body.editedAt);

      // Quitar la fecha (null) también se puede.
      const sin = await ctx.http().patch(`/api/v1/assignments/${e.asg.id}`).set(e.teacher.auth).send({ dueDate: null });
      expect(sin.body.dueDate).toBeNull();
      expect(sin.body.mediaKeys).toEqual([up.body.key]);
    });

    it('solo el profesor del salón; material ajeno o ya eliminado -> 400; material eliminado ya incluido se conserva', async () => {
      const e = await escenario(ctx);
      const otro = await registrar(ctx, 'PROFESOR');
      expect((await ctx.http().patch(`/api/v1/assignments/${e.asg.id}`).set(otro.auth).send({ allowLate: false })).status).toBe(404);
      expect((await ctx.http().get(`/api/v1/assignments/${e.asg.id}`).set(otro.auth)).status).toBe(404);
      expect((await ctx.http().patch(`/api/v1/assignments/${e.asg.id}`).set(e.student.auth).send({ allowLate: false })).status).toBe(403);
      expect((await ctx.http().patch(`/api/v1/assignments/${e.asg.id}`).set(e.teacher.auth).send({ dueDate: 'mañana' })).status).toBe(400);

      const ajeno = await subir(otro, 'ajeno.pdf');
      expect((await ctx.http().patch(`/api/v1/assignments/${e.asg.id}`).set(e.teacher.auth).send({ mediaKeys: [ajeno.body.key] })).status).toBe(400);

      const viejo = await subir(e.teacher, 'viejo.pdf');
      await ctx.http().patch(`/api/v1/assignments/${e.asg.id}`).set(e.teacher.auth).send({ mediaKeys: [viejo.body.key] });
      await ctx.http().delete(`/api/v1/media/${viejo.body.key}`).set(e.teacher.auth);
      const borrado = await subir(e.teacher, 'borrado.pdf');
      await ctx.http().delete(`/api/v1/media/${borrado.body.key}`).set(e.teacher.auth);
      expect((await ctx.http().patch(`/api/v1/assignments/${e.asg.id}`).set(e.teacher.auth).send({ mediaKeys: [viejo.body.key, borrado.body.key] })).status).toBe(400);
      const ok = await ctx.http().patch(`/api/v1/assignments/${e.asg.id}`).set(e.teacher.auth).send({ mediaKeys: [viejo.body.key], instructions: 'x' });
      expect(ok.status).toBe(200);
      expect(ok.body.media.map((m: any) => m.name)).toEqual(['viejo.pdf']);
    });
  });

  describe('[#20] entrega sin fecha', () => {
    it('actividad solo de material: rechaza dueDate (crear, bulk y editar) y acepta sin fecha', async () => {
      const t = await registrar(ctx, 'PROFESOR');
      const salon = await crearSalon(ctx, t);
      const up = await ctx.http().post('/api/v1/media/upload').set(t.auth).attach('file', Buffer.from('texto'), 'n.txt');
      const act = await ctx.http().post('/api/v1/activities').set(t.auth).send({ title: 'Solo lectura', mediaKeys: [up.body.key] });
      const fecha = new Date(Date.now() + 3 * 86400000).toISOString();

      const uno = await ctx.http().post('/api/v1/assignments').set(t.auth).send({ activityId: act.body.id, classroomId: salon.id, dueDate: fecha });
      expect(uno.status).toBe(400);
      expect(uno.body.code).toBe('DUE_DATE_NOT_ALLOWED');
      expect(uno.body.errors).toEqual([{ field: '/dueDate', message: expect.any(String) }]);
      const varios = await ctx.http().post('/api/v1/assignments/bulk').set(t.auth).send({ activityId: act.body.id, classroomIds: [salon.id], dueDate: fecha });
      expect(varios.status).toBe(400);
      expect(varios.body.code).toBe('DUE_DATE_NOT_ALLOWED');
      // Todo o nada: la que falló no creó nada.
      expect((await ctx.http().get('/api/v1/assignments').set(t.auth)).body).toEqual([]);

      const ok = await ctx.http().post('/api/v1/assignments').set(t.auth).send({ activityId: act.body.id, classroomId: salon.id });
      expect(ok.status).toBe(201);
      expect(ok.body.dueDate).toBeNull();
      const edit = await ctx.http().patch(`/api/v1/assignments/${ok.body.id}`).set(t.auth).send({ dueDate: fecha });
      expect(edit.status).toBe(400);
      expect(edit.body.code).toBe('DUE_DATE_NOT_ALLOWED');
      const limpia = await ctx.http().patch(`/api/v1/assignments/${ok.body.id}`).set(t.auth).send({ dueDate: null, instructions: 'x' });
      expect(limpia.status).toBe(200);
      expect(limpia.body).toMatchObject({ dueDate: null, templateType: null });
    });

    it('con minijuego la fecha sigue permitida al crear y al editar', async () => {
      const e = await escenario(ctx);
      const nueva = new Date(Date.now() + 5 * 86400000).toISOString();
      const r = await ctx.http().patch(`/api/v1/assignments/${e.asg.id}`).set(e.teacher.auth).send({ dueDate: nueva });
      expect(r.status).toBe(200);
      expect(r.body.dueDate).toBe(nueva);
    });

    it('dueDate null u omitida publica sin fecha: nunca atrasada ni tarde, y va al final de la bandeja', async () => {
      const t = await registrar(ctx, 'PROFESOR');
      const s = await registrar(ctx, 'ESTUDIANTE');
      const salon = await crearSalon(ctx, t);
      await unirse(ctx, s, salon.joinCode);
      const libre = await crearActividad(ctx, t, { title: 'Libre' });
      const r = await ctx.http().post('/api/v1/assignments').set(t.auth).send({ activityId: libre.id, classroomId: salon.id, dueDate: null });
      expect(r.status).toBe(201);
      expect(r.body.dueDate).toBeNull();
      const omitida = await crearActividad(ctx, t, { title: 'Omitida' });
      const b = await ctx.http().post('/api/v1/assignments/bulk').set(t.auth).send({ activityId: omitida.id, classroomIds: [salon.id] });
      expect(b.status).toBe(201);
      const conFecha = await crearActividad(ctx, t, { title: 'Con fecha' });
      await publicar(ctx, t, conFecha.id, salon.id);

      const me = await ctx.http().get('/api/v1/assignments/me').set(s.auth);
      expect(me.body[0]).toMatchObject({ title: 'Con fecha', estado: 'pendiente' });
      expect(me.body.slice(1).map((x: any) => [x.dueDate, x.estado])).toEqual([[null, 'pendiente'], [null, 'pendiente']]);
      expect(me.body.slice(1).map((x: any) => x.title).sort()).toEqual(['Libre', 'Omitida']);

      const p = await play(s, r.body.id);
      expect(p.status).toBe(200);
      expect(p.body.dueDate).toBeNull();
      const env = await enviar(s, { id: randomUUID(), assignmentId: r.body.id, respuestas: respuestasCorrectas() });
      expect(env.status).toBe(201);
      expect(env.body.late).toBe(false);

      const prog = await ctx.http().get(`/api/v1/classrooms/${salon.id}/progress`).set(t.auth);
      expect(prog.body.assignments.find((x: any) => x.title === 'Libre').dueDate).toBeNull();
      const lista = await ctx.http().get('/api/v1/assignments').set(t.auth);
      expect(lista.body.filter((x: any) => x.dueDate === null)).toHaveLength(2);
    });
  });

  describe('GET /assignments/me', () => {
    it('lista ordenada por dueDate con la forma del contrato y estados', async () => {
      const t = await registrar(ctx, 'PROFESOR');
      const s = await registrar(ctx, 'ESTUDIANTE');
      const salon = await crearSalon(ctx, t);
      await unirse(ctx, s, salon.joinCode);
      const mk = async (title: string, days: number) => {
        const a = await crearActividad(ctx, t, { title });
        return publicar(ctx, t, a.id, salon.id, new Date(Date.now() + days * 86400000).toISOString());
      };
      const tarde = await mk('Lejana', 10);
      const pasada = await mk('Vencida', -2);
      const proxima = await mk('Próxima', 1);
      await enviar(s, { id: randomUUID(), assignmentId: proxima.id, respuestas: respuestasCorrectas() });
      const res = await ctx.http().get('/api/v1/assignments/me').set(s.auth);
      expect(res.status).toBe(200);
      expect(res.body.map((x: any) => x.title)).toEqual(['Vencida', 'Próxima', 'Lejana']);
      expect(res.body.map((x: any) => x.estado)).toEqual(['atrasada', 'completada', 'pendiente']);
      expect(Object.keys(res.body[0]).sort()).toEqual([
        'classroomId', 'classroomName', 'dueDate', 'editedAt', 'estado', 'hasMaterial', 'id', 'templateSkin', 'templateType', 'title',
      ]);
      expect(res.body[0]).toMatchObject({ classroomName: 'Salón 1', templateType: 'seleccionar_objetivo', templateSkin: 'rana_nenufar', hasMaterial: false });
      expect([tarde.id, pasada.id]).toBeDefined();
    });

    it('solo muestra asignaciones de los salones del alumno', async () => {
      const e = await escenario(ctx);
      const otra = await escenario(ctx);
      const res = await ctx.http().get('/api/v1/assignments/me').set(e.student.auth);
      expect(res.body.map((x: any) => x.id)).toEqual([e.asg.id]);
      expect(otra.asg.id).not.toBe(e.asg.id);
    });
  });

  describe('GET /assignments/:id/play', () => {
    it('[7.1] nunca contiene `correcta` (ni como clave ni como texto)', async () => {
      const e = await escenario(ctx);
      const res = await play(e.student, e.asg.id);
      expect(res.status).toBe(200);
      expect(JSON.stringify(res.body)).not.toContain('correcta');
      expect(res.body.contentSnapshot.preguntas[0].opciones[0]).toEqual({ id: 0, texto: 'Opción 0' });
      expect(Object.keys(res.body).sort()).toEqual([
        'attempt', 'contentSnapshot', 'dueDate', 'editedAt', 'id', 'instructions', 'media', 'settings', 'templateSkin', 'templateType', 'title',
      ]);
      // el snapshot guardado sí conserva la respuesta correcta (solo se oculta al cliente)
      const row = await ctx.prisma.assignment.findUniqueOrThrow({ where: { id: e.asg.id } });
      expect(JSON.stringify(row.contentSnapshot)).toContain('correcta');
    });

    it('incluye el material con URL firmada y, tras responder, el intento', async () => {
      const t = await registrar(ctx, 'PROFESOR');
      const s = await registrar(ctx, 'ESTUDIANTE');
      const salon = await crearSalon(ctx, t);
      await unirse(ctx, s, salon.joinCode);
      const pdf = Buffer.from('%PDF-1.4\nhola');
      const up = await ctx.http().post('/api/v1/media/upload').set(t.auth).attach('file', pdf, 'lectura.pdf');
      const act = await crearActividad(ctx, t, { mediaKeys: [up.body.key] });
      const asg = await publicar(ctx, t, act.id, salon.id);
      let p = await play(s, asg.id);
      expect(p.body.media).toEqual([{ key: up.body.key, name: 'lectura.pdf', contentType: 'application/pdf', url: expect.stringContaining('/media/file?key=') }]);
      expect(p.body.attempt).toBeNull();
      const me = await ctx.http().get('/api/v1/assignments/me').set(s.auth);
      expect(me.body[0].hasMaterial).toBe(true);
      await enviar(s, { id: randomUUID(), assignmentId: asg.id, respuestas: respuestasCorrectas() });
      p = await play(s, asg.id);
      expect(p.body.attempt).toEqual({ score: 3, total: 3, late: false });
    });

    it('actividad solo con material: play sin minijuego y attempts -> 400', async () => {
      const t = await registrar(ctx, 'PROFESOR');
      const s = await registrar(ctx, 'ESTUDIANTE');
      const salon = await crearSalon(ctx, t);
      await unirse(ctx, s, salon.joinCode);
      const up = await ctx.http().post('/api/v1/media/upload').set(t.auth).attach('file', Buffer.from('texto plano'), 'n.txt');
      const act = await ctx.http().post('/api/v1/activities').set(t.auth).send({ title: 'Solo lectura', mediaKeys: [up.body.key] });
      // Sin minijuego no hay fecha de entrega: se publica con dueDate null.
      const pub = await ctx.http().post('/api/v1/assignments').set(t.auth).send({ activityId: act.body.id, classroomId: salon.id, dueDate: null });
      expect(pub.status).toBe(201);
      const asg = pub.body;
      const p = await play(s, asg.id);
      expect(p.body.contentSnapshot).toBeNull();
      expect(p.body.templateType).toBeNull();
      expect((await enviar(s, { id: randomUUID(), assignmentId: asg.id, respuestas: [{ preguntaId: 'q1', opcionId: 0 }] })).status).toBe(400);
    });
  });

  describe('POST /attempts', () => {
    it('califica por id de opción y devuelve la forma del contrato (201)', async () => {
      const e = await escenario(ctx);
      const res = await enviar(e.student, {
        id: randomUUID(),
        assignmentId: e.asg.id,
        respuestas: [{ preguntaId: 'q1', opcionId: 1, responseMs: 900 }, { preguntaId: 'q2', opcionId: 0 }, { preguntaId: 'q3', opcionId: 1 }],
      });
      expect(res.status).toBe(201);
      expect(res.body).toEqual({
        score: 2, total: 3, late: false,
        detalle: [{ questionId: 'q1', isCorrect: true }, { questionId: 'q2', isCorrect: false }, { questionId: 'q3', isCorrect: true }],
      });
      const answers = await ctx.prisma.attemptAnswer.findMany({ orderBy: { questionId: 'asc' } });
      expect(answers.map((a) => [a.questionId, a.optionId, a.isCorrect, a.responseMs])).toEqual([['q1', 1, true, 900], ['q2', 0, false, null], ['q3', 1, true, null]]);
    });

    it('el orden de las respuestas enviadas no importa (se valida por id, no por índice)', async () => {
      const e = await escenario(ctx);
      const res = await enviar(e.student, {
        id: randomUUID(), assignmentId: e.asg.id,
        respuestas: [{ preguntaId: 'q3', opcionId: 1 }, { preguntaId: 'q1', opcionId: 1 }, { preguntaId: 'q2', opcionId: 1 }],
      });
      expect(res.body.score).toBe(3);
      expect(res.body.detalle.map((d: any) => d.questionId)).toEqual(['q1', 'q2', 'q3']);
    });

    it('[7.1] misma pregunta repetida -> 400 (no infla el puntaje) y no guarda nada', async () => {
      const e = await escenario(ctx);
      const res = await enviar(e.student, {
        id: randomUUID(), assignmentId: e.asg.id,
        respuestas: [{ preguntaId: 'q1', opcionId: 1 }, { preguntaId: 'q1', opcionId: 1 }, { preguntaId: 'q1', opcionId: 1 }],
      });
      expect(res.status).toBe(400);
      expect(res.headers['content-type']).toContain('application/problem+json');
      expect(await ctx.prisma.attempt.count()).toBe(0);
    });

    it('respuestas incompletas, de más, pregunta u opción desconocida -> 400', async () => {
      const e = await escenario(ctx);
      const base = { id: randomUUID(), assignmentId: e.asg.id };
      const casos = [
        [{ preguntaId: 'q1', opcionId: 1 }],
        [...respuestasCorrectas(3), { preguntaId: 'q4', opcionId: 1 }],
        [{ preguntaId: 'q1', opcionId: 1 }, { preguntaId: 'q2', opcionId: 1 }, { preguntaId: 'qX', opcionId: 1 }],
        [{ preguntaId: 'q1', opcionId: 1 }, { preguntaId: 'q2', opcionId: 1 }, { preguntaId: 'q3', opcionId: 99 }],
        [],
      ];
      for (const respuestas of casos) expect((await enviar(e.student, { ...base, respuestas })).status).toBe(400);
      expect((await enviar(e.student, { ...base, id: 'no-uuid', respuestas: respuestasCorrectas() })).status).toBe(400);
      expect((await enviar(e.student, { ...base, respuestas: [{ preguntaId: 'q1', opcionId: -1 }, { preguntaId: 'q2', opcionId: 1 }, { preguntaId: 'q3', opcionId: 1 }] })).status).toBe(400);
      expect(await ctx.prisma.attempt.count()).toBe(0);
    });

    it('[7.1] mismo intento enviado dos veces -> mismo resultado y una sola fila', async () => {
      const e = await escenario(ctx);
      const body = { id: randomUUID(), assignmentId: e.asg.id, respuestas: respuestasCorrectas(3, 0) };
      const r1 = await enviar(e.student, body);
      const r2 = await enviar(e.student, body);
      expect([r1.status, r2.status]).toEqual([201, 201]);
      expect(r2.body).toEqual(r1.body);
      expect(r1.body.score).toBe(0);
      expect(await ctx.prisma.attempt.count()).toBe(1);
      expect(await ctx.prisma.attemptAnswer.count()).toBe(3);
    });

    it('reenvío con otro id para la misma asignación devuelve el intento ya guardado (un intento, D3)', async () => {
      const e = await escenario(ctx);
      const r1 = await enviar(e.student, { id: randomUUID(), assignmentId: e.asg.id, respuestas: respuestasCorrectas(3, 1) });
      const r2 = await enviar(e.student, { id: randomUUID(), assignmentId: e.asg.id, respuestas: respuestasCorrectas(3, 0) });
      expect(r2.status).toBe(201);
      expect(r2.body).toEqual(r1.body);
      expect(await ctx.prisma.attempt.count()).toBe(1);
    });

    it('envíos concurrentes del mismo intento -> una sola fila y resultados idénticos', async () => {
      const e = await escenario(ctx);
      const body = { id: randomUUID(), assignmentId: e.asg.id, respuestas: respuestasCorrectas() };
      const res = await Promise.all(Array.from({ length: 6 }, () => enviar(e.student, body)));
      expect(res.every((r) => r.status === 201)).toBe(true);
      expect(new Set(res.map((r) => JSON.stringify(r.body))).size).toBe(1);
      expect(await ctx.prisma.attempt.count()).toBe(1);
      expect(await ctx.prisma.attemptAnswer.count()).toBe(3);
    });

    it('[7.1] intento de otro alumno con un UUID ajeno -> 409 y no filtra su resultado', async () => {
      const e = await escenario(ctx);
      const otro = await registrar(ctx, 'ESTUDIANTE');
      await unirse(ctx, otro, e.salon.joinCode);
      const id = randomUUID();
      const propio = await enviar(e.student, { id, assignmentId: e.asg.id, respuestas: respuestasCorrectas() });
      expect(propio.status).toBe(201);
      const robo = await enviar(otro, { id, assignmentId: e.asg.id, respuestas: respuestasCorrectas(3, 0) });
      expect(robo.status).toBe(409);
      expect(robo.body.code).toBe('ATTEMPT_ID_TAKEN');
      expect(JSON.stringify(robo.body)).not.toContain('detalle');
      expect(await ctx.prisma.attempt.count()).toBe(1);
      // el otro alumno sí puede enviar su propio intento con id nuevo
      expect((await enviar(otro, { id: randomUUID(), assignmentId: e.asg.id, respuestas: respuestasCorrectas(3, 0) })).status).toBe(201);
    });

    it('UUID ajeno enviado en carrera (mismo id, dos alumnos a la vez) -> uno 201 y otro 409', async () => {
      const e = await escenario(ctx);
      const otro = await registrar(ctx, 'ESTUDIANTE');
      await unirse(ctx, otro, e.salon.joinCode);
      const id = randomUUID();
      const [a, b] = await Promise.all([
        enviar(e.student, { id, assignmentId: e.asg.id, respuestas: respuestasCorrectas() }),
        enviar(otro, { id, assignmentId: e.asg.id, respuestas: respuestasCorrectas() }),
      ]);
      expect([a.status, b.status].sort()).toEqual([201, 409]);
      expect(await ctx.prisma.attempt.count()).toBe(1);
    });

    it('un alumno que no es miembro no puede enviar (404); un profesor no puede enviar (403)', async () => {
      const e = await escenario(ctx);
      const ajeno = await registrar(ctx, 'ESTUDIANTE');
      expect((await enviar(ajeno, { id: randomUUID(), assignmentId: e.asg.id, respuestas: respuestasCorrectas() })).status).toBe(404);
      expect((await enviar(e.teacher, { id: randomUUID(), assignmentId: e.asg.id, respuestas: respuestasCorrectas() })).status).toBe(403);
    });

    it('entrega tardía (allowLate=true) queda marcada late=true', async () => {
      const e = await escenario(ctx, { dueDate: new Date(Date.now() - 3600_000).toISOString(), allowLate: true });
      const res = await enviar(e.student, { id: randomUUID(), assignmentId: e.asg.id, respuestas: respuestasCorrectas() });
      expect(res.status).toBe(201);
      expect(res.body.late).toBe(true);
      expect((await ctx.prisma.attempt.findFirstOrThrow()).late).toBe(true);
      const prog = await ctx.http().get(`/api/v1/classrooms/${e.salon.id}/progress`).set(e.teacher.auth);
      expect(prog.body.cells[0]).toMatchObject({ estado: 'completado', late: true });
    });

    it('allowLate=false y fecha vencida -> 403 y no se guarda', async () => {
      const e = await escenario(ctx, { dueDate: new Date(Date.now() - 3600_000).toISOString(), allowLate: false });
      const res = await enviar(e.student, { id: randomUUID(), assignmentId: e.asg.id, respuestas: respuestasCorrectas() });
      expect(res.status).toBe(403);
      expect(res.body.code).toBe('DEADLINE_PASSED');
      expect(await ctx.prisma.attempt.count()).toBe(0);
    });

    it('CHECK de la base: score > total se rechaza aunque se salte la API', async () => {
      const e = await escenario(ctx);
      await expect(ctx.prisma.attempt.create({ data: { id: randomUUID(), assignmentId: e.asg.id, studentId: e.student.id, score: 5, total: 3 } })).rejects.toThrow();
      await expect(ctx.prisma.attempt.create({ data: { id: randomUUID(), assignmentId: e.asg.id, studentId: e.student.id, score: -1, total: 3 } })).rejects.toThrow();
    });
  });

  describe('GET /classrooms/:id/progress', () => {
    it('devuelve assignments, students y una celda por alumno x asignación con estados', async () => {
      const t = await registrar(ctx, 'PROFESOR');
      const [a, b] = [await registrar(ctx, 'ESTUDIANTE', 'Ana'), await registrar(ctx, 'ESTUDIANTE', 'Beto')];
      const salon = await crearSalon(ctx, t);
      await unirse(ctx, a, salon.joinCode);
      await unirse(ctx, b, salon.joinCode);
      const act1 = await crearActividad(ctx, t, { title: 'Uno' });
      const act2 = await crearActividad(ctx, t, { title: 'Dos' });
      const futura = await publicar(ctx, t, act1.id, salon.id, new Date(Date.now() + 86400000).toISOString());
      const vencida = await publicar(ctx, t, act2.id, salon.id, new Date(Date.now() - 86400000).toISOString());
      await enviar(a, { id: randomUUID(), assignmentId: futura.id, respuestas: respuestasCorrectas() });
      const res = await ctx.http().get(`/api/v1/classrooms/${salon.id}/progress`).set(t.auth);
      expect(res.status).toBe(200);
      expect(Object.keys(res.body).sort()).toEqual(['assignments', 'cells', 'students']);
      expect(res.body.assignments.map((x: any) => x.title)).toEqual(['Dos', 'Uno']);
      expect(res.body.students).toEqual([{ studentId: a.id, name: 'Ana', lastName: 'Apellido Prueba', avatarId: null }, { studentId: b.id, name: 'Beto', lastName: 'Apellido Prueba', avatarId: null }]);
      expect(res.body.cells).toHaveLength(4);
      const cell = (s: string, asg: string) => res.body.cells.find((c: any) => c.studentId === s && c.assignmentId === asg);
      expect(cell(a.id, futura.id)).toEqual({ studentId: a.id, assignmentId: futura.id, estado: 'completado', score: 3, total: 3, late: false, submittedAt: expect.any(String) });
      expect(cell(b.id, futura.id)).toMatchObject({ estado: 'pendiente', score: null, submittedAt: null });
      expect(cell(a.id, vencida.id).estado).toBe('atrasado');
      expect(cell(b.id, vencida.id).estado).toBe('atrasado');
      expect(JSON.stringify(res.body)).not.toContain('@');
    });
  });
});

describe('GET /assignments (profesor)', () => {
  let ctx: TestCtx;
  beforeAll(async () => (ctx = await createTestApp()));
  afterAll(() => ctx.app.close());
  beforeEach(() => resetDb(ctx.prisma, ctx.app.get(BadgesService)));

  it('lista solo sus asignaciones con submittedCount y memberCount; no ve las de otro profesor', async () => {
    const e = await escenario(ctx);
    const otroAlumno = await registrar(ctx, 'ESTUDIANTE');
    await unirse(ctx, otroAlumno, e.salon.joinCode);
    await ctx.http().post('/api/v1/attempts').set(e.student.auth).send({ id: randomUUID(), assignmentId: e.asg.id, respuestas: respuestasCorrectas() });
    const ajeno = await escenario(ctx);
    const res = await ctx.http().get('/api/v1/assignments').set(e.teacher.auth);
    expect(res.status).toBe(200);
    expect(res.body).toEqual([{
      id: e.asg.id, title: 'Actividad de prueba', classroomId: e.salon.id, classroomName: 'Salón 1', dueDate: expect.any(String),
      allowLate: true, templateType: 'seleccionar_objetivo', templateSkin: 'rana_nenufar', submittedCount: 1, memberCount: 2, editedAt: null,
    }]);
    const otro = await ctx.http().get('/api/v1/assignments').set(ajeno.teacher.auth);
    expect(otro.body.map((x: any) => x.id)).toEqual([ajeno.asg.id]);
  });

  it('alumno -> 403; sin token -> 401; profesor sin asignaciones -> []', async () => {
    const e = await escenario(ctx);
    expect((await ctx.http().get('/api/v1/assignments').set(e.student.auth)).status).toBe(403);
    expect((await ctx.http().get('/api/v1/assignments')).status).toBe(401);
    const nuevo = await registrar(ctx, 'PROFESOR');
    expect((await ctx.http().get('/api/v1/assignments').set(nuevo.auth)).body).toEqual([]);
  });
});
