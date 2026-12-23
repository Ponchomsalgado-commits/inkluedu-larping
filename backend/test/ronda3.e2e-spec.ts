import { BadgesService } from '../src/badges/badges.service';
import { POSITIVE_BADGE_CODES } from '../src/catalog/badge-catalog';
import {
  Actor, crearActividad, crearSalon, createTestApp, publicar, registrar, resetDb, TestCtx, unirse,
} from './helpers';

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(8)]);
const API = '/api/v1';

describe('Ronda 3 (e2e)', () => {
  let ctx: TestCtx;
  beforeAll(async () => (ctx = await createTestApp()));
  afterAll(() => ctx.app.close());
  beforeEach(() => resetDb(ctx.prisma, ctx.app.get(BadgesService)));

  const ganar = async (student: Actor, codes: string[]) => {
    for (const code of codes) {
      const b = await ctx.prisma.badge.findUniqueOrThrow({ where: { code } });
      await ctx.prisma.studentBadge.create({ data: { studentId: student.id, badgeId: b.id } });
    }
  };
  const alumnoCon = async (name: string, lastName: string | null) => {
    const s = await registrar(ctx, 'ESTUDIANTE', name);
    await ctx.prisma.user.update({ where: { id: s.id }, data: { lastName } });
    return s;
  };

  describe('nombre y apellidos', () => {
    const reg = (b: object) => ctx.http().post(`${API}/auth/registro`).send(b);
    const base = { email: 'n@test.local', password: 'Password123', name: 'Ana', role: 'ESTUDIANTE' };

    it('lastName es obligatorio para ESTUDIANTE (ausente, vacío o solo espacios -> 400)', async () => {
      for (const lastName of [undefined, '', '   ', 123]) {
        const r = await reg({ ...base, lastName });
        expect(r.status).toBe(400);
        expect(r.body.errors[0].field).toBe('/lastName');
      }
      expect((await reg({ ...base, lastName: 'x'.repeat(121) })).status).toBe(400);
      const ok = await reg({ ...base, lastName: ' García López ' });
      expect(ok.status).toBe(201);
      expect(ok.body.user).toMatchObject({ name: 'Ana', lastName: 'García López', showcase: [] });
    });

    it('lastName es opcional para PROFESOR (null si falta)', async () => {
      const r = await reg({ ...base, role: 'PROFESOR' });
      expect(r.status).toBe(201);
      expect(r.body.user.lastName).toBeNull();
      const me = await ctx.http().get(`${API}/profile/me`).set({ Authorization: `Bearer ${r.body.accessToken}` });
      expect(me.body).toMatchObject({ lastName: null, showcase: [] });
    });

    it('members y progress se ordenan por apellido y nombre, con los sin apellido al final', async () => {
      const t = await registrar(ctx, 'PROFESOR');
      const salon = await crearSalon(ctx, t);
      const a = await alumnoCon('Zoe', 'Álvarez');
      const b = await alumnoCon('Beto', 'Pérez');
      const c = await alumnoCon('Ana', 'Pérez');
      const d = await alumnoCon('Ana', null);
      for (const s of [a, b, c, d]) await unirse(ctx, s, salon.joinCode);
      const esperado = [a.id, c.id, b.id, d.id];
      const m = await ctx.http().get(`${API}/classrooms/${salon.id}/members`).set(t.auth);
      expect(m.body.map((x: any) => x.studentId)).toEqual(esperado);
      expect(m.body[3].lastName).toBeNull();
      const p = await ctx.http().get(`${API}/classrooms/${salon.id}/progress`).set(t.auth);
      expect(p.body.students.map((x: any) => x.studentId)).toEqual(esperado);
      expect(p.body.students[0]).toEqual({ studentId: a.id, name: 'Zoe', lastName: 'Álvarez', avatarId: null });
    });

    it('PATCH member: corrige nombre y apellidos (solo lo enviado)', async () => {
      const t = await registrar(ctx, 'PROFESOR');
      const s = await alumnoCon('Ana', 'Lopez');
      const salon = await crearSalon(ctx, t);
      await unirse(ctx, s, salon.joinCode);
      const url = `${API}/classrooms/${salon.id}/members/${s.id}`;
      const r = await ctx.http().patch(url).set(t.auth).send({ lastName: ' López Ruiz ' });
      expect(r.status).toBe(200);
      expect(r.body).toEqual({ studentId: s.id, name: 'Ana', lastName: 'López Ruiz', email: s.email, avatarId: null, joinedAt: expect.any(String) });
      const r2 = await ctx.http().patch(url).set(t.auth).send({ name: 'Anita', lastName: 'Soto' });
      expect(r2.body).toMatchObject({ name: 'Anita', lastName: 'Soto' });
      expect(r2.body.email).toBe(s.email); // el profesor ve el correo de acceso, nunca otro dato de contacto
      expect(Object.keys(r2.body).sort()).toEqual(['avatarId', 'email', 'joinedAt', 'lastName', 'name', 'studentId']);
      // El nombre real no cambia: la corrección es solo de este salón.
      expect((await ctx.prisma.user.findUniqueOrThrow({ where: { id: s.id } })).name).toBe('Ana');
    });

    it('la corrección solo la ve el profesor de ese salón (otro profesor y compañeros ven el nombre real)', async () => {
      const t1 = await registrar(ctx, 'PROFESOR');
      const t2 = await registrar(ctx, 'PROFESOR');
      const s = await alumnoCon('Ana', 'Lopez');
      const comp = await alumnoCon('Beto', 'Ruiz');
      const salon1 = await crearSalon(ctx, t1);
      const salon2 = await crearSalon(ctx, t2);
      for (const salon of [salon1, salon2]) await unirse(ctx, s, salon.joinCode);
      await unirse(ctx, comp, salon1.joinCode);
      await ctx.http().patch(`${API}/classrooms/${salon1.id}/members/${s.id}`).set(t1.auth).send({ name: 'Anita', lastName: 'López Soto' });
      const v1 = await ctx.http().get(`${API}/classrooms/${salon1.id}/members`).set(t1.auth);
      expect(v1.body.find((x: any) => x.studentId === s.id)).toMatchObject({ name: 'Anita', lastName: 'López Soto' });
      const p1 = await ctx.http().get(`${API}/classrooms/${salon1.id}/progress`).set(t1.auth);
      expect(p1.body.students.find((x: any) => x.studentId === s.id)).toMatchObject({ name: 'Anita' });
      const v2 = await ctx.http().get(`${API}/classrooms/${salon2.id}/members`).set(t2.auth);
      expect(v2.body.find((x: any) => x.studentId === s.id)).toMatchObject({ name: 'Ana', lastName: 'Lopez' });
      const ov = await ctx.http().get(`${API}/classrooms/${salon1.id}/overview`).set(comp.auth);
      expect(JSON.stringify(ov.body)).not.toContain('Anita');
    });

    it('PATCH member: validación, rol equivocado y recursos ajenos', async () => {
      const t = await registrar(ctx, 'PROFESOR');
      const otro = await registrar(ctx, 'PROFESOR');
      const s = await alumnoCon('Ana', 'Lopez');
      const fuera = await alumnoCon('Fuera', 'Del Salón');
      const salon = await crearSalon(ctx, t);
      await unirse(ctx, s, salon.joinCode);
      const url = `${API}/classrooms/${salon.id}/members/${s.id}`;
      expect((await ctx.http().patch(url).set(t.auth).send({ name: '' })).status).toBe(400);
      expect((await ctx.http().patch(url).set(t.auth).send({ lastName: 'x'.repeat(121) })).status).toBe(400);
      expect((await ctx.http().patch(url).set(s.auth).send({ name: 'Hack' })).status).toBe(403);
      expect((await ctx.http().patch(url).set(otro.auth).send({ name: 'Hack' })).status).toBe(404);
      expect((await ctx.http().patch(`${API}/classrooms/${salon.id}/members/${fuera.id}`).set(t.auth).send({ name: 'Hack' })).status).toBe(404);
      expect((await ctx.http().patch(url).send({ name: 'x' })).status).toBe(401);
      expect((await ctx.prisma.user.findUniqueOrThrow({ where: { id: fuera.id } })).name).toBe('Fuera');
    });
  });

  describe('POST /auth/password', () => {
    it('cambia la contraseña, revoca todas las sesiones y entrega un par nuevo', async () => {
      const u = await registrar(ctx, 'ESTUDIANTE');
      const otraSesion = await ctx.http().post(`${API}/auth/login`).send({ email: u.email, password: 'Password123' });
      const r = await ctx.http().post(`${API}/auth/password`).set(u.auth).send({ currentPassword: 'Password123', newPassword: 'NuevaClave456' });
      expect(r.status).toBe(200);
      expect(Object.keys(r.body).sort()).toEqual(['accessToken', 'refreshToken']);
      // El par nuevo funciona (se prueba primero: presentar uno revocado dispara la detección de reutilización).
      expect((await ctx.http().post(`${API}/auth/refrescar`).send({ refreshToken: r.body.refreshToken })).status).toBe(200);
      for (const viejo of [u.refreshToken, otraSesion.body.refreshToken]) {
        const x = await ctx.http().post(`${API}/auth/refrescar`).send({ refreshToken: viejo });
        expect(x.status).toBe(401);
      }
      expect((await ctx.http().post(`${API}/auth/login`).send({ email: u.email, password: 'Password123' })).status).toBe(401);
      expect((await ctx.http().post(`${API}/auth/login`).send({ email: u.email, password: 'NuevaClave456' })).status).toBe(200);
    });

    it('contraseña actual incorrecta -> 400 WRONG_PASSWORD (nunca 401) y no cambia nada', async () => {
      const u = await registrar(ctx, 'PROFESOR');
      const r = await ctx.http().post(`${API}/auth/password`).set(u.auth).send({ currentPassword: 'Incorrecta1', newPassword: 'NuevaClave456' });
      expect(r.status).toBe(400);
      expect(r.body.code).toBe('WRONG_PASSWORD');
      expect((await ctx.http().post(`${API}/auth/refrescar`).send({ refreshToken: u.refreshToken })).status).toBe(200);
      expect((await ctx.http().post(`${API}/auth/login`).send({ email: u.email, password: 'Password123' })).status).toBe(200);
    });

    it('validación y autenticación', async () => {
      const u = await registrar(ctx, 'ESTUDIANTE');
      const corta = await ctx.http().post(`${API}/auth/password`).set(u.auth).send({ currentPassword: 'Password123', newPassword: '1234567' });
      expect(corta.status).toBe(400);
      expect(corta.body.code).toBe('VALIDATION_ERROR');
      expect((await ctx.http().post(`${API}/auth/password`).set(u.auth).send({})).status).toBe(400);
      expect((await ctx.http().post(`${API}/auth/password`).send({ currentPassword: 'Password123', newPassword: 'NuevaClave456' })).status).toBe(401);
    });
  });

  describe('overview y membresía del alumno', () => {
    it('devuelve el salón sin correos ni calificaciones, con isMe, lastInitial y estados', async () => {
      const t = await registrar(ctx, 'PROFESOR');
      await ctx.prisma.user.update({ where: { id: t.id }, data: { lastName: 'Ramos Díaz' } });
      const me = await alumnoCon('Ana', 'García López');
      const otro = await alumnoCon('Luis', 'Pérez');
      const sin = await alumnoCon('Sin', null);
      const salon = await crearSalon(ctx, t);
      for (const s of [me, otro, sin]) await unirse(ctx, s, salon.joinCode);
      const act = await crearActividad(ctx, t);
      const pasada = await publicar(ctx, t, act.id, salon.id, new Date(Date.now() - 86400000).toISOString());
      const hecha = await publicar(ctx, t, act.id, salon.id, new Date(Date.now() + 2 * 86400000).toISOString());
      const futura = await publicar(ctx, t, act.id, salon.id, new Date(Date.now() + 9 * 86400000).toISOString());
      await ctx.prisma.attempt.create({ data: { id: '11111111-1111-4111-8111-111111111111', assignmentId: hecha.id, studentId: me.id, score: 2, total: 3 } });
      await ctx.prisma.attempt.create({ data: { id: '22222222-2222-4222-8222-222222222222', assignmentId: pasada.id, studentId: otro.id, score: 1, total: 3 } });
      await ganar(otro, ['PRIMER_PASO']);
      await ctx.http().put(`${API}/profile/me`).set(otro.auth).send({ showcase: ['PRIMER_PASO'] });

      const r = await ctx.http().get(`${API}/classrooms/${salon.id}/overview`).set(me.auth);
      expect(r.status).toBe(200);
      expect(r.body).toMatchObject({ id: salon.id, name: 'Salón 1', type: 'GRUPO', teacher: { lastName: 'Ramos Díaz' } });
      expect(Object.keys(r.body.teacher).sort()).toEqual(['lastName', 'name']);
      expect(r.body.assignments.map((a: any) => [a.id, a.estado])).toEqual([
        [pasada.id, 'atrasada'], [hecha.id, 'completada'], [futura.id, 'pendiente'],
      ]);
      expect(r.body.assignments[0]).toEqual({ id: pasada.id, title: expect.any(String), dueDate: expect.any(String), estado: 'atrasada', hasMaterial: false, editedAt: null });
      expect(r.body.classmates).toEqual([
        { studentId: me.id, name: 'Ana', lastInitial: 'G.', avatarId: null, isMe: true, showcase: [] },
        { studentId: otro.id, name: 'Luis', lastInitial: 'P.', avatarId: null, isMe: false, showcase: [{ code: 'PRIMER_PASO', name: 'Primer paso', level: 1, maxLevel: 1 }] },
        { studentId: sin.id, name: 'Sin', lastInitial: null, avatarId: null, isMe: false, showcase: [] },
      ]);
      const txt = JSON.stringify(r.body);
      expect(txt).not.toContain('@');
      expect(txt).not.toMatch(/score|total|email/);
      expect(txt).not.toContain('López');
      expect(txt).not.toContain('Pérez');
    });

    it('tutoría INDIVIDUAL: classmates vacío', async () => {
      const t = await registrar(ctx, 'PROFESOR');
      const s = await registrar(ctx, 'ESTUDIANTE');
      const salon = await crearSalon(ctx, t, 'INDIVIDUAL');
      await unirse(ctx, s, salon.joinCode);
      const r = await ctx.http().get(`${API}/classrooms/${salon.id}/overview`).set(s.auth);
      expect(r.status).toBe(200);
      expect(r.body.classmates).toEqual([]);
      expect(r.body.type).toBe('INDIVIDUAL');
    });

    it('overview: alumno no miembro 404, profesor 403, sin sesión 401, id inválido 400', async () => {
      const t = await registrar(ctx, 'PROFESOR');
      const s = await registrar(ctx, 'ESTUDIANTE');
      const salon = await crearSalon(ctx, t);
      expect((await ctx.http().get(`${API}/classrooms/${salon.id}/overview`).set(s.auth)).status).toBe(404);
      expect((await ctx.http().get(`${API}/classrooms/${salon.id}/overview`).set(t.auth)).status).toBe(403);
      expect((await ctx.http().get(`${API}/classrooms/${salon.id}/overview`)).status).toBe(401);
      expect((await ctx.http().get(`${API}/classrooms/no-es-uuid/overview`).set(s.auth)).status).toBe(400);
    });

    it('DELETE membership: sale del salón, conserva intentos; la segunda vez 404', async () => {
      const t = await registrar(ctx, 'PROFESOR');
      const s = await registrar(ctx, 'ESTUDIANTE');
      const salon = await crearSalon(ctx, t);
      await unirse(ctx, s, salon.joinCode);
      const act = await crearActividad(ctx, t);
      const asg = await publicar(ctx, t, act.id, salon.id);
      await ctx.prisma.attempt.create({ data: { id: '33333333-3333-4333-8333-333333333333', assignmentId: asg.id, studentId: s.id, score: 1, total: 3 } });
      const url = `${API}/classrooms/${salon.id}/membership`;
      expect((await ctx.http().delete(url).set(t.auth)).status).toBe(403);
      expect((await ctx.http().delete(url).set(s.auth)).status).toBe(204);
      expect(await ctx.prisma.attempt.count({ where: { studentId: s.id } })).toBe(1);
      expect((await ctx.http().delete(url).set(s.auth)).status).toBe(404);
      expect((await ctx.http().get(`${API}/classrooms/${salon.id}/overview`).set(s.auth)).status).toBe(404);
      expect((await ctx.http().get(`${API}/classrooms/${salon.id}/members`).set(t.auth)).body).toEqual([]);
    });

    it('DELETE membership: alumno que nunca fue miembro 404 y no toca a otros', async () => {
      const t = await registrar(ctx, 'PROFESOR');
      const miembro = await registrar(ctx, 'ESTUDIANTE');
      const intruso = await registrar(ctx, 'ESTUDIANTE');
      const salon = await crearSalon(ctx, t);
      await unirse(ctx, miembro, salon.joinCode);
      expect((await ctx.http().delete(`${API}/classrooms/${salon.id}/membership`).set(intruso.auth)).status).toBe(404);
      expect(await ctx.prisma.classroomMember.count({ where: { classroomId: salon.id } })).toBe(1);
    });
  });

  describe('logros', () => {
    it('GET /students/me/badges/all lista todo el catálogo con howTo y earned', async () => {
      const s = await registrar(ctx, 'ESTUDIANTE');
      await ganar(s, ['CONSTANCIA']);
      const r = await ctx.http().get(`${API}/students/me/badges/all`).set(s.auth);
      expect(r.status).toBe(200);
      expect(r.body.map((b: any) => b.code)).toEqual(POSITIVE_BADGE_CODES);
      for (const b of r.body) {
        expect(Object.keys(b).sort()).toEqual([
          'awardedAt', 'code', 'description', 'earned', 'howTo', 'level', 'maxLevel', 'name', 'nextTarget', 'streakCount',
        ]);
        expect(b.howTo.length).toBeGreaterThan(5);
        expect(`${b.description} ${b.howTo}`).not.toMatch(/[{}]/);
      }
      expect(r.body.filter((b: any) => b.earned).map((b: any) => b.code)).toEqual(['CONSTANCIA']);
      const primer = r.body.find((b: any) => b.code === 'PRIMER_PASO');
      const constancia = r.body.find((b: any) => b.code === 'CONSTANCIA');
      expect(primer).toMatchObject({ earned: false, awardedAt: null, level: 0, maxLevel: 1, nextTarget: 1 });
      expect(constancia).toMatchObject({ earned: true, level: 1, maxLevel: 5, nextTarget: 5 });
      expect(constancia.awardedAt).toEqual(expect.any(String));
      const solo = await ctx.http().get(`${API}/students/me/badges`).set(s.auth);
      expect(solo.body.map((b: any) => b.code)).toEqual(['CONSTANCIA']);
    });

    it('badges/all: profesor 403 y sin sesión 401', async () => {
      const t = await registrar(ctx, 'PROFESOR');
      expect((await ctx.http().get(`${API}/students/me/badges/all`).set(t.auth)).status).toBe(403);
      expect((await ctx.http().get(`${API}/students/me/badges/all`)).status).toBe(401);
    });

    it('showcase: acepta ganadas (máx. 3), se refleja en GET y se puede vaciar', async () => {
      const s = await registrar(ctx, 'ESTUDIANTE');
      await ganar(s, ['PRIMER_PASO', 'CONSTANCIA', 'EXPLORADOR']);
      const put = (body: object) => ctx.http().put(`${API}/profile/me`).set(s.auth).send(body);
      const r = await put({ showcase: ['EXPLORADOR', 'PRIMER_PASO', 'CONSTANCIA'] });
      expect(r.status).toBe(200);
      expect(r.body.showcase).toEqual(['EXPLORADOR', 'PRIMER_PASO', 'CONSTANCIA']);
      expect((await ctx.http().get(`${API}/profile/me`).set(s.auth)).body.showcase).toEqual(['EXPLORADOR', 'PRIMER_PASO', 'CONSTANCIA']);
      const omitido = await put({ avatarId: null });
      expect(omitido.body.showcase).toEqual(['EXPLORADOR', 'PRIMER_PASO', 'CONSTANCIA']);
      expect((await put({ showcase: [] })).body.showcase).toEqual([]);
    });

    it('showcase: insignia no ganada, inexistente, repetida o más de 3 -> 400 PROFILE_ITEM_UNAVAILABLE', async () => {
      const s = await registrar(ctx, 'ESTUDIANTE');
      await ganar(s, ['PRIMER_PASO', 'CONSTANCIA', 'EXPLORADOR', 'RACHA_SEMANAL']);
      const put = (body: object) => ctx.http().put(`${API}/profile/me`).set(s.auth).send(body);
      expect((await put({ showcase: ['PRIMER_PASO'] })).status).toBe(200);
      for (const showcase of [['PRIMER_PASO', 'PRIMER_PASO'], ['INVENTADA'], ['PRIMER_PASO', 'CONSTANCIA', 'EXPLORADOR', 'RACHA_SEMANAL']]) {
        const r = await put({ showcase });
        expect(r.status).toBe(400);
        expect(r.body.code).toBe('PROFILE_ITEM_UNAVAILABLE');
      }
      const otro = await registrar(ctx, 'ESTUDIANTE');
      const r = await ctx.http().put(`${API}/profile/me`).set(otro.auth).send({ showcase: ['PRIMER_PASO'] });
      expect(r.status).toBe(400);
      expect(r.body.code).toBe('PROFILE_ITEM_UNAVAILABLE');
      expect((await ctx.http().get(`${API}/profile/me`).set(otro.auth)).body.showcase).toEqual([]);
      expect((await put({ showcase: 'PRIMER_PASO' })).status).toBe(400);
      expect((await ctx.http().get(`${API}/profile/me`).set(s.auth)).body.showcase).toEqual(['PRIMER_PASO']);
    });

    it('showcase: el profesor no puede usar PUT /profile/me', async () => {
      const t = await registrar(ctx, 'PROFESOR');
      expect((await ctx.http().put(`${API}/profile/me`).set(t.auth).send({ showcase: [] })).status).toBe(403);
    });
  });

  describe('actividades', () => {
    const subirImagen = async (t: Actor, nombre = 'a.png') => {
      const up = await ctx.http().post(`${API}/media/upload`).set(t.auth).attach('file', PNG, nombre);
      expect(up.status).toBe(201);
      return up.body.key as string;
    };

    it('list: questionCount, assignedCount, mediaCount, thumbnailUrl y archivedAt', async () => {
      const t = await registrar(ctx, 'PROFESOR');
      const salon = await crearSalon(ctx, t);
      const conPreguntas = await crearActividad(ctx, t, { title: 'Con preguntas' });
      await publicar(ctx, t, conPreguntas.id, salon.id);
      await publicar(ctx, t, conPreguntas.id, salon.id);
      const key = await subirImagen(t);
      const pdf = await ctx.http().post(`${API}/media/upload`).set(t.auth).attach('file', Buffer.from('%PDF-1.4\n%x'), 'x.pdf');
      expect(pdf.status).toBe(201);
      const soloMaterial = await ctx.http().post(`${API}/activities`).set(t.auth).send({ title: 'Solo material', mediaKeys: [pdf.body.key, key] });
      expect(soloMaterial.status).toBe(201);
      const r = await ctx.http().get(`${API}/activities`).set(t.auth);
      expect(r.status).toBe(200);
      const por = Object.fromEntries(r.body.map((a: any) => [a.title, a]));
      expect(por['Con preguntas']).toMatchObject({ questionCount: 3, assignedCount: 2, mediaCount: 0, thumbnailUrl: null, archivedAt: null });
      expect(por['Con preguntas'].template).toMatchObject({ type: 'seleccionar_objetivo' });
      expect(por['Solo material']).toMatchObject({ questionCount: 0, assignedCount: 0, mediaCount: 2, template: null });
      expect(por['Solo material'].thumbnailUrl).toEqual(expect.stringContaining(key));
    });

    it('list sin actividades devuelve []', async () => {
      const t = await registrar(ctx, 'PROFESOR');
      expect((await ctx.http().get(`${API}/activities`).set(t.auth)).body).toEqual([]);
    });

    it('archived=true lista la papelera; archive/unarchive la mueven; 404 ajeno; 403 alumno', async () => {
      const t = await registrar(ctx, 'PROFESOR');
      const otro = await registrar(ctx, 'PROFESOR');
      const s = await registrar(ctx, 'ESTUDIANTE');
      const a = await crearActividad(ctx, t, { title: 'A' });
      await crearActividad(ctx, t, { title: 'B' });
      const titulos = async (q: string) => (await ctx.http().get(`${API}/activities${q}`).set(t.auth)).body.map((x: any) => x.title).sort();
      expect(await titulos('')).toEqual(['A', 'B']);
      expect(await titulos('?archived=true')).toEqual([]);
      expect((await ctx.http().post(`${API}/activities/${a.id}/archive`).set(t.auth)).status).toBe(204);
      expect(await titulos('?archived=false')).toEqual(['B']);
      expect(await titulos('?archived=true')).toEqual(['A']);
      const arch = (await ctx.http().get(`${API}/activities?archived=true`).set(t.auth)).body[0];
      expect(arch.archivedAt).toEqual(expect.any(String));
      expect((await ctx.http().post(`${API}/activities/${a.id}/unarchive`).set(otro.auth)).status).toBe(404);
      expect((await ctx.http().post(`${API}/activities/${a.id}/unarchive`).set(s.auth)).status).toBe(403);
      expect(await titulos('?archived=true')).toEqual(['A']);
      expect((await ctx.http().post(`${API}/activities/${a.id}/unarchive`).set(t.auth)).status).toBe(204);
      expect(await titulos('')).toEqual(['A', 'B']);
      expect((await ctx.http().get(`${API}/activities?archived=quizas`).set(t.auth)).status).toBe(400);
      expect((await ctx.http().get(`${API}/activities?archived=true`).set(otro.auth)).body).toEqual([]);
      expect((await ctx.http().get(`${API}/activities`).set(s.auth)).status).toBe(403);
    });

    it('duplicate: copia independiente «Copia de …»; ajena 404; alumno 403', async () => {
      const t = await registrar(ctx, 'PROFESOR');
      const otro = await registrar(ctx, 'PROFESOR');
      const s = await registrar(ctx, 'ESTUDIANTE');
      const key = await subirImagen(t);
      const a = await crearActividad(ctx, t, { title: 'Original', mediaKeys: [key], instructions: 'Hola', settings: { letra: 30 } });
      const r = await ctx.http().post(`${API}/activities/${a.id}/duplicate`).set(t.auth);
      expect(r.status).toBe(201);
      expect(r.body.id).not.toBe(a.id);
      expect(r.body).toMatchObject({ title: 'Copia de Original', mediaKeys: [key], instructions: 'Hola', archivedAt: null });
      expect(r.body.settings.letra).toBe(30);
      expect(r.body.contentJson.preguntas).toHaveLength(3);
      await ctx.http().patch(`${API}/activities/${r.body.id}`).set(t.auth).send({ title: 'Otra' });
      expect((await ctx.http().get(`${API}/activities/${a.id}`).set(t.auth)).body.title).toBe('Original');
      const larga = await crearActividad(ctx, t, { title: 'x'.repeat(150) });
      const l = await ctx.http().post(`${API}/activities/${larga.id}/duplicate`).set(t.auth);
      expect(l.status).toBe(201);
      expect(l.body.title.length).toBeLessThanOrEqual(150);
      expect((await ctx.http().post(`${API}/activities/${a.id}/duplicate`).set(otro.auth)).status).toBe(404);
      expect((await ctx.http().post(`${API}/activities/${a.id}/duplicate`).set(s.auth)).status).toBe(403);
      expect(await ctx.prisma.teacherActivity.count({ where: { teacherId: otro.id } })).toBe(0);
    });
  });

  describe('POST /assignments/bulk', () => {
    const due = () => new Date(Date.now() + 5 * 86400000).toISOString();

    it('publica en varios salones con snapshot propio, en el orden pedido', async () => {
      const t = await registrar(ctx, 'PROFESOR');
      const s1 = await crearSalon(ctx, t);
      const s2 = await crearSalon(ctx, t);
      const act = await crearActividad(ctx, t);
      const r = await ctx.http().post(`${API}/assignments/bulk`).set(t.auth).send({ activityId: act.id, classroomIds: [s2.id, s1.id, s2.id], dueDate: due(), allowLate: false });
      expect(r.status).toBe(201);
      expect(r.body).toEqual([{ id: expect.any(String), classroomId: s2.id }, { id: expect.any(String), classroomId: s1.id }]);
      const rows = await ctx.prisma.assignment.findMany({ where: { activityId: act.id } });
      expect(rows).toHaveLength(2);
      for (const a of rows) {
        expect(a.allowLate).toBe(false);
        expect(a.templateType).toBe('seleccionar_objetivo');
        expect(a.contentSnapshot).not.toBeNull();
      }
    });

    it('un salón ajeno o inexistente -> 404 y NO se crea ninguna asignación', async () => {
      const t = await registrar(ctx, 'PROFESOR');
      const otro = await registrar(ctx, 'PROFESOR');
      const mio = await crearSalon(ctx, t);
      const ajeno = await crearSalon(ctx, otro);
      const act = await crearActividad(ctx, t);
      const body = (ids: string[]) => ({ activityId: act.id, classroomIds: ids, dueDate: due() });
      const r = await ctx.http().post(`${API}/assignments/bulk`).set(t.auth).send(body([mio.id, ajeno.id]));
      expect(r.status).toBe(404);
      const r2 = await ctx.http().post(`${API}/assignments/bulk`).set(t.auth).send(body([mio.id, '99999999-9999-4999-8999-999999999999']));
      expect(r2.status).toBe(404);
      expect(await ctx.prisma.assignment.count()).toBe(0);
    });

    it('actividad ajena 404, archivada 409, salón inactivo 409; sin escribir nada', async () => {
      const t = await registrar(ctx, 'PROFESOR');
      const otro = await registrar(ctx, 'PROFESOR');
      const mio = await crearSalon(ctx, t);
      const inactivo = await crearSalon(ctx, t);
      await ctx.prisma.classroom.update({ where: { id: inactivo.id }, data: { active: false } });
      const act = await crearActividad(ctx, t);
      const ajena = await crearActividad(ctx, otro);
      const post = (b: object) => ctx.http().post(`${API}/assignments/bulk`).set(t.auth).send(b);
      expect((await post({ activityId: ajena.id, classroomIds: [mio.id], dueDate: due() })).status).toBe(404);
      expect((await post({ activityId: act.id, classroomIds: [mio.id, inactivo.id], dueDate: due() })).status).toBe(409);
      await ctx.http().post(`${API}/activities/${act.id}/archive`).set(t.auth);
      const arch = await post({ activityId: act.id, classroomIds: [mio.id], dueDate: due() });
      expect(arch.status).toBe(409);
      expect(arch.body.code).toBe('ACTIVITY_ARCHIVED');
      expect(await ctx.prisma.assignment.count()).toBe(0);
    });

    it('validación: 1..20 salones, uuids, fecha; alumno 403; sin sesión 401', async () => {
      const t = await registrar(ctx, 'PROFESOR');
      const s = await registrar(ctx, 'ESTUDIANTE');
      const mio = await crearSalon(ctx, t);
      const act = await crearActividad(ctx, t);
      const post = (b: object, headers: Record<string, string> = t.auth) => ctx.http().post(`${API}/assignments/bulk`).set(headers).send(b);
      const ids21 = Array.from({ length: 21 }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`);
      expect((await post({ activityId: act.id, classroomIds: [], dueDate: due() })).status).toBe(400);
      expect((await post({ activityId: act.id, classroomIds: ids21, dueDate: due() })).status).toBe(400);
      expect((await post({ activityId: act.id, classroomIds: ['x'], dueDate: due() })).status).toBe(400);
      expect((await post({ activityId: act.id, classroomIds: [mio.id], dueDate: 'mañana' })).status).toBe(400);
      expect((await post({ activityId: act.id, classroomIds: [mio.id], dueDate: due() }, s.auth)).status).toBe(403);
      expect((await post({ activityId: act.id, classroomIds: [mio.id], dueDate: due() }, {})).status).toBe(401);
      expect(await ctx.prisma.assignment.count()).toBe(0);
    });

    it('si falla una escritura a mitad, la transacción revierte todo', async () => {
      const t = await registrar(ctx, 'PROFESOR');
      const s1 = await crearSalon(ctx, t);
      const s2 = await crearSalon(ctx, t);
      const act = await crearActividad(ctx, t);
      // Se fuerza un fallo en el 2º insert con un trigger temporal.
      await ctx.prisma.$executeRawUnsafe(`
        CREATE FUNCTION fallar_segundo() RETURNS trigger AS $$
        BEGIN IF NEW.classroom_id = '${s2.id}' THEN RAISE EXCEPTION 'fallo simulado'; END IF; RETURN NEW; END; $$ LANGUAGE plpgsql`);
      await ctx.prisma.$executeRawUnsafe('CREATE TRIGGER trg_fallar BEFORE INSERT ON assignments FOR EACH ROW EXECUTE FUNCTION fallar_segundo()');
      try {
        const r = await ctx.http().post(`${API}/assignments/bulk`).set(t.auth).send({ activityId: act.id, classroomIds: [s1.id, s2.id], dueDate: due() });
        expect(r.status).toBe(500);
        expect(await ctx.prisma.assignment.count()).toBe(0);
      } finally {
        await ctx.prisma.$executeRawUnsafe('DROP TRIGGER trg_fallar ON assignments');
        await ctx.prisma.$executeRawUnsafe('DROP FUNCTION fallar_segundo()');
      }
    });
  });

  describe('seed', () => {
    it('es idempotente y restablece nombre y apellidos de las cuentas demo', async () => {
      const { seedDemo } = await import('../src/seed');
      await seedDemo(ctx.prisma);
      await ctx.prisma.user.update({ where: { email: 'alumno1@demo.test' }, data: { name: 'Cambiado', lastName: null } });
      await seedDemo(ctx.prisma);
      const u = await ctx.prisma.user.findMany({ where: { email: { endsWith: '@demo.test' } }, orderBy: { email: 'asc' }, select: { email: true, name: true, lastName: true } });
      expect(u).toEqual([
        { email: 'alumno1@demo.test', name: 'Ana', lastName: 'García López' },
        { email: 'alumno2@demo.test', name: 'Luis', lastName: 'Pérez Ramos' },
        { email: 'profe@demo.test', name: 'Profe', lastName: 'Demo' },
      ]);
      const login = await ctx.http().post(`${API}/auth/login`).send({ email: 'alumno1@demo.test', password: 'Demo12345' });
      expect(login.body.user).toMatchObject({ name: 'Ana', lastName: 'García López' });
    });
  });
});
