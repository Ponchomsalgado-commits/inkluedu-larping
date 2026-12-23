import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { BadgesService } from '../src/badges/badges.service';
import { crearSalon, createTestApp, registrar, resetDb, TestCtx, unirse } from './helpers';

// PNG mínimo válido (1x1).
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

describe('Perfil: fotos y banners del catálogo (e2e)', () => {
  let ctx: TestCtx;
  const dir = mkdtempSync(join(tmpdir(), 'inklu-perfil-'));
  mkdirSync(join(dir, 'avatares'));
  mkdirSync(join(dir, 'banners'));
  writeFileSync(join(dir, 'avatares', 'avatar-01.png'), PNG);
  writeFileSync(join(dir, 'avatares', 'avatar-02.png'), PNG);
  writeFileSync(join(dir, 'banners', 'banner-01.png'), PNG);
  writeFileSync(join(dir, 'avatares', 'avatar-03.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>'); // SVG: se ignora

  beforeAll(async () => (ctx = await createTestApp(undefined, { PERFIL_ASSETS_DIR: dir, PERFIL_AVATARES: '20', PERFIL_BANNERS: '10' })));
  afterAll(() => ctx.app.close());
  beforeEach(() => resetDb(ctx.prisma, ctx.app.get(BadgesService)));

  it('el catálogo tiene 20 fotos y 10 banners; solo están disponibles los que existen en la carpeta', async () => {
    const s = await registrar(ctx, 'ESTUDIANTE');
    const r = await ctx.http().get('/api/v1/profile/catalog').set(s.auth);
    expect(r.status).toBe(200);
    expect(r.body.avatars).toHaveLength(20);
    expect(r.body.banners).toHaveLength(10);
    expect(r.body.avatars[0]).toEqual({ id: 'avatar-01', kind: 'AVATAR', label: 'Foto 1', available: true, version: expect.any(Number) });
    expect(r.body.avatars.filter((a: any) => a.available).map((a: any) => a.id)).toEqual(['avatar-01', 'avatar-02']);
    expect(r.body.avatars[2]).toMatchObject({ id: 'avatar-03', available: false, version: null }); // el SVG no cuenta
    expect(r.body.banners.filter((a: any) => a.available).map((a: any) => a.id)).toEqual(['banner-01']);
  });

  it('el catálogo exige sesión', async () => {
    expect((await ctx.http().get('/api/v1/profile/catalog')).status).toBe(401);
  });

  it('el alumno elige foto y banner, y se refleja en /profile/me y en el login', async () => {
    const s = await registrar(ctx, 'ESTUDIANTE');
    const r = await ctx.http().put('/api/v1/profile/me').set(s.auth).send({ avatarId: 'avatar-02', bannerId: 'banner-01' });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ id: s.id, role: 'ESTUDIANTE', avatarId: 'avatar-02', bannerId: 'banner-01' });
    const me = await ctx.http().get('/api/v1/profile/me').set(s.auth);
    expect(me.body).toMatchObject({ avatarId: 'avatar-02', bannerId: 'banner-01' });
    const login = await ctx.http().post('/api/v1/auth/login').send({ email: s.email, password: 'Password123' });
    expect(login.body.user).toMatchObject({ avatarId: 'avatar-02', bannerId: 'banner-01' });
  });

  it('un campo omitido no se toca y null lo quita', async () => {
    const s = await registrar(ctx, 'ESTUDIANTE');
    await ctx.http().put('/api/v1/profile/me').set(s.auth).send({ avatarId: 'avatar-01', bannerId: 'banner-01' });
    const solo = await ctx.http().put('/api/v1/profile/me').set(s.auth).send({ avatarId: 'avatar-02' });
    expect(solo.body).toMatchObject({ avatarId: 'avatar-02', bannerId: 'banner-01' });
    const quitar = await ctx.http().put('/api/v1/profile/me').set(s.auth).send({ bannerId: null });
    expect(quitar.body).toMatchObject({ avatarId: 'avatar-02', bannerId: null });
  });

  it('rechaza espacios vacíos, ids inexistentes, tipo cruzado y texto libre (400)', async () => {
    const s = await registrar(ctx, 'ESTUDIANTE');
    const put = (b: object) => ctx.http().put('/api/v1/profile/me').set(s.auth).send(b);
    expect((await put({ avatarId: 'avatar-05' })).status).toBe(400); // espacio en blanco
    expect((await put({ avatarId: 'avatar-21' })).status).toBe(400); // fuera de rango
    expect((await put({ avatarId: 'banner-01' })).status).toBe(400); // tipo cruzado
    expect((await put({ bannerId: 'avatar-01' })).status).toBe(400);
    expect((await put({ avatarId: '../../etc/passwd' })).status).toBe(400);
    expect((await put({ avatarId: 'https://evil.example/x.png' })).status).toBe(400);
    const r = await put({ avatarId: 'avatar-05' });
    expect(r.body.code).toBe('PROFILE_ITEM_UNAVAILABLE');
    const me = await ctx.http().get('/api/v1/profile/me').set(s.auth);
    expect(me.body).toMatchObject({ avatarId: null, bannerId: null });
  });

  it('solo los alumnos eligen: el profesor recibe 403 y sin sesión 401', async () => {
    const p = await registrar(ctx, 'PROFESOR');
    expect((await ctx.http().put('/api/v1/profile/me').set(p.auth).send({ avatarId: 'avatar-01' })).status).toBe(403);
    expect((await ctx.http().put('/api/v1/profile/me').send({ avatarId: 'avatar-01' })).status).toBe(401);
  });

  it('los alumnos NO pueden subir imágenes: no existen rutas de subida de perfil', async () => {
    const s = await registrar(ctx, 'ESTUDIANTE');
    for (const ruta of ['/api/v1/profile/upload', '/api/v1/profile/avatar', '/api/v1/profile/assets']) {
      for (const metodo of ['post', 'put'] as const) {
        const r = await ctx.http()[metodo](ruta).set(s.auth).attach('file', PNG, 'x.png');
        expect([404, 405]).toContain(r.status);
      }
    }
    // Ni siquiera colando campos extra en el perfil: se descartan (whitelist).
    const r = await ctx.http().put('/api/v1/profile/me').set(s.auth).send({ avatarId: 'avatar-01', avatarUrl: 'https://evil.example/x.png' });
    expect(r.status).toBe(200);
    expect(JSON.stringify(r.body)).not.toContain('evil.example');
  });

  it('sirve la imagen del catálogo sin sesión, con cabeceras seguras; vacío o inválido -> 404', async () => {
    const ok = await ctx.http().get('/api/v1/profile/assets/avatar-01');
    expect(ok.status).toBe(200);
    expect(ok.headers['content-type']).toContain('image/png');
    expect(ok.headers['x-content-type-options']).toBe('nosniff');
    expect(ok.headers['cache-control']).toContain('max-age');
    expect((await ctx.http().get('/api/v1/profile/assets/avatar-05')).status).toBe(404);
    expect((await ctx.http().get('/api/v1/profile/assets/avatar-03')).status).toBe(404); // SVG ignorado
    expect((await ctx.http().get('/api/v1/profile/assets/..%2F..%2F.env')).status).toBe(404);
    expect((await ctx.http().get('/api/v1/profile/assets/avatar-1')).status).toBe(404);
  });

  it('el profesor ve la foto y el correo de acceso de sus alumnos en miembros, y en el tablero solo la foto', async () => {
    const p = await registrar(ctx, 'PROFESOR');
    const s = await registrar(ctx, 'ESTUDIANTE', 'Ana');
    const salon = await crearSalon(ctx, p);
    await unirse(ctx, s, salon.joinCode);
    await ctx.http().put('/api/v1/profile/me').set(s.auth).send({ avatarId: 'avatar-02' });
    const m = await ctx.http().get(`/api/v1/classrooms/${salon.id}/members`).set(p.auth);
    expect(m.body[0]).toEqual({ studentId: s.id, name: 'Ana', lastName: 'Apellido Prueba', email: s.email, avatarId: 'avatar-02', joinedAt: expect.any(String) });
    const pr = await ctx.http().get(`/api/v1/classrooms/${salon.id}/progress`).set(p.auth);
    expect(pr.body.students[0]).toEqual({ studentId: s.id, name: 'Ana', lastName: 'Apellido Prueba', avatarId: 'avatar-02' });
  });
});
