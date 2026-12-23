import { BadgesService } from '../src/badges/badges.service';
import { Actor, crearSalon, createTestApp, registrar, resetDb, TestCtx, unirse } from './helpers';

const API = '/api/v1';
const UUID_AUSENTE = '00000000-0000-4000-8000-000000000000';

describe('Perfil de compañero (e2e)', () => {
  let ctx: TestCtx;
  beforeAll(async () => (ctx = await createTestApp()));
  afterAll(() => ctx.app.close());
  beforeEach(() => resetDb(ctx.prisma, ctx.app.get(BadgesService)));

  const alumno = async (name: string, lastName: string | null, extra: Record<string, unknown> = {}) => {
    const s = await registrar(ctx, 'ESTUDIANTE', name);
    await ctx.prisma.user.update({ where: { id: s.id }, data: { lastName, ...extra } });
    return s;
  };
  const ganar = async (student: Actor, code: string, level = 1) => {
    const b = await ctx.prisma.badge.findUniqueOrThrow({ where: { code } });
    await ctx.prisma.studentBadge.create({ data: { studentId: student.id, badgeId: b.id, level } });
  };
  const perfil = (quien: Actor, salonId: string, objetivoId: string) =>
    ctx.http().get(`${API}/classrooms/${salonId}/classmates/${objetivoId}`).set(quien.auth);

  async function escenario() {
    const t = await registrar(ctx, 'PROFESOR');
    const salon = await crearSalon(ctx, t);
    const yo = await alumno('Ana', 'García López');
    const otro = await alumno('Luis', 'Pérez Ruiz', { avatarId: 'avatar-01', bannerId: 'banner-01' });
    await unirse(ctx, yo, salon.joinCode);
    await unirse(ctx, otro, salon.joinCode);
    return { t, salon, yo, otro };
  }

  it('devuelve foto, banner, vitrina, inicial del apellido y salones en común', async () => {
    const { salon, yo, otro } = await escenario();
    await ganar(otro, 'PRIMER_PASO');
    await ctx.prisma.user.update({ where: { id: otro.id }, data: { showcase: ['PRIMER_PASO'] } });
    const r = await perfil(yo, salon.id, otro.id);
    expect(r.status).toBe(200);
    expect(r.body).toEqual({
      studentId: otro.id,
      name: 'Luis',
      lastInitial: 'P.',
      avatarId: 'avatar-01',
      bannerId: 'banner-01',
      showcase: [{ code: 'PRIMER_PASO', name: 'Primer paso', level: 1, maxLevel: 1 }],
      sharedClassrooms: 1,
    });
  });

  it('no expone correo, apellido completo ni calificaciones (claves exactas)', async () => {
    const { salon, yo, otro } = await escenario();
    const r = await perfil(yo, salon.id, otro.id);
    expect(Object.keys(r.body).sort()).toEqual(
      ['avatarId', 'bannerId', 'lastInitial', 'name', 'sharedClassrooms', 'showcase', 'studentId'],
    );
    const txt = JSON.stringify(r.body);
    expect(txt).not.toContain('@');
    expect(txt).not.toContain('Pérez');
    expect(txt).not.toContain('Ruiz');
  });

  it('puede pedir su propio perfil', async () => {
    const { salon, yo } = await escenario();
    const r = await perfil(yo, salon.id, yo.id);
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ studentId: yo.id, name: 'Ana', lastInitial: 'G.' });
  });

  it('sin foto, banner ni vitrina: null y [] (sin 500); sin apellido: lastInitial null', async () => {
    const t = await registrar(ctx, 'PROFESOR');
    const salon = await crearSalon(ctx, t);
    const yo = await alumno('Ana', 'García');
    const sin = await alumno('Sin', null);
    await unirse(ctx, yo, salon.joinCode);
    await unirse(ctx, sin, salon.joinCode);
    const r = await perfil(yo, salon.id, sin.id);
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ avatarId: null, bannerId: null, showcase: [], lastInitial: null });
  });

  it('filtra de la vitrina códigos de insignia que ya no existen', async () => {
    const { salon, yo, otro } = await escenario();
    await ctx.prisma.user.update({ where: { id: otro.id }, data: { showcase: ['YA_NO_EXISTE'] } });
    const r = await perfil(yo, salon.id, otro.id);
    expect(r.status).toBe(200);
    expect(r.body.showcase).toEqual([]);
  });

  it('la vitrina trae el nivel del compañero y los niveles totales (perfil y overview)', async () => {
    const { salon, yo, otro } = await escenario();
    await ganar(otro, 'CONSTANCIA', 3);
    await ctx.prisma.user.update({ where: { id: otro.id }, data: { showcase: ['CONSTANCIA'] } });
    const esperado = { code: 'CONSTANCIA', name: expect.any(String), level: 3, maxLevel: 5 };
    expect((await perfil(yo, salon.id, otro.id)).body.showcase).toEqual([esperado]);
    const ov = await ctx.http().get(`${API}/classrooms/${salon.id}/overview`).set(yo.auth);
    expect(ov.body.classmates.find((c: any) => c.studentId === otro.id).showcase).toEqual([esperado]);
  });

  it('una insignia en la vitrina que el compañero no ha ganado no se muestra', async () => {
    const { salon, yo, otro } = await escenario();
    await ctx.prisma.user.update({ where: { id: otro.id }, data: { showcase: ['CONSTANCIA'] } });
    expect((await perfil(yo, salon.id, otro.id)).body.showcase).toEqual([]);
  });

  describe('sharedClassrooms', () => {
    it('cuenta los salones activos donde coinciden y no los de uno solo', async () => {
      const { salon, yo, otro } = await escenario();
      const t2 = await registrar(ctx, 'PROFESOR');
      const s2 = await crearSalon(ctx, t2);
      const s3 = await crearSalon(ctx, t2);
      const s4 = await crearSalon(ctx, t2);
      await unirse(ctx, yo, s2.joinCode);
      await unirse(ctx, otro, s2.joinCode); // en común
      await unirse(ctx, yo, s3.joinCode); // solo yo
      await unirse(ctx, otro, s4.joinCode); // solo el otro
      expect((await perfil(yo, salon.id, otro.id)).body.sharedClassrooms).toBe(2);
      await unirse(ctx, yo, s4.joinCode);
      expect((await perfil(yo, salon.id, otro.id)).body.sharedClassrooms).toBe(3);
    });

    it('un salón inactivo no cuenta', async () => {
      const { salon, yo, otro } = await escenario();
      const t2 = await registrar(ctx, 'PROFESOR');
      const s2 = await crearSalon(ctx, t2);
      await unirse(ctx, yo, s2.joinCode);
      await unirse(ctx, otro, s2.joinCode);
      await ctx.prisma.classroom.update({ where: { id: s2.id }, data: { active: false } });
      expect((await perfil(yo, salon.id, otro.id)).body.sharedClassrooms).toBe(1);
    });

    it('el salón actual siempre cuenta, aunque esté inactivo (overview lo sigue mostrando)', async () => {
      const { salon, yo, otro } = await escenario();
      await ctx.prisma.classroom.update({ where: { id: salon.id }, data: { active: false } });
      const r = await perfil(yo, salon.id, otro.id);
      expect(r.status).toBe(200);
      expect(r.body.sharedClassrooms).toBe(1);
    });
  });

  describe('acceso (siempre 404 para no revelar quién existe)', () => {
    it('alumno que no es miembro del salón', async () => {
      const { salon, otro } = await escenario();
      const ajeno = await alumno('Ajeno', 'Pérez');
      expect((await perfil(ajeno, salon.id, otro.id)).status).toBe(404);
    });

    it('el objetivo no es miembro de ese salón', async () => {
      const { salon, yo } = await escenario();
      const otroSalon = await registrar(ctx, 'PROFESOR').then((t) => crearSalon(ctx, t));
      const fuera = await alumno('Fuera', 'Pérez');
      await unirse(ctx, fuera, otroSalon.joinCode);
      expect((await perfil(yo, salon.id, fuera.id)).status).toBe(404);
      expect((await perfil(yo, salon.id, UUID_AUSENTE)).status).toBe(404);
    });

    it('compañero que salió del salón', async () => {
      const { salon, yo, otro } = await escenario();
      await ctx.http().delete(`${API}/classrooms/${salon.id}/membership`).set(otro.auth);
      expect((await perfil(yo, salon.id, otro.id)).status).toBe(404);
    });

    it('tutoría INDIVIDUAL: no hay compañeros', async () => {
      const t = await registrar(ctx, 'PROFESOR');
      const salon = await crearSalon(ctx, t, 'INDIVIDUAL');
      const yo = await alumno('Ana', 'García');
      await unirse(ctx, yo, salon.joinCode);
      expect((await perfil(yo, salon.id, yo.id)).status).toBe(404);
    });

    it('salón que no existe', async () => {
      const { yo, otro } = await escenario();
      expect((await perfil(yo, UUID_AUSENTE, otro.id)).status).toBe(404);
    });
  });

  describe('validación y roles', () => {
    it('ids que no son UUID -> 400', async () => {
      const { salon, yo, otro } = await escenario();
      expect((await ctx.http().get(`${API}/classrooms/no-es-uuid/classmates/${otro.id}`).set(yo.auth)).status).toBe(400);
      expect((await ctx.http().get(`${API}/classrooms/${salon.id}/classmates/no-es-uuid`).set(yo.auth)).status).toBe(400);
    });

    it('sin token -> 401', async () => {
      const { salon, otro } = await escenario();
      expect((await ctx.http().get(`${API}/classrooms/${salon.id}/classmates/${otro.id}`)).status).toBe(401);
    });

    it('un profesor (incluso el dueño del salón) -> 403', async () => {
      const { t, salon, otro } = await escenario();
      expect((await perfil(t, salon.id, otro.id)).status).toBe(403);
    });
  });
});
