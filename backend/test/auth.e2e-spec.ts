import { BadgesService } from '../src/badges/badges.service';
import { createHash } from 'node:crypto';
import { createTestApp, resetDb, TestCtx } from './helpers';

describe('Auth (e2e)', () => {
  let ctx: TestCtx;
  beforeAll(async () => (ctx = await createTestApp()));
  afterAll(() => ctx.app.close());
  beforeEach(() => resetDb(ctx.prisma, ctx.app.get(BadgesService)));

  const reg = (body: object) => ctx.http().post('/api/v1/auth/registro').send(body);
  const base = { email: 'a@test.local', password: 'Password123', name: 'Ana', lastName: 'García López', role: 'PROFESOR' };

  it('registro devuelve 201 con tokens y user sin hash', async () => {
    const res = await reg(base);
    expect(res.status).toBe(201);
    expect(Object.keys(res.body).sort()).toEqual(['accessToken', 'refreshToken', 'user']);
    expect(res.body.user).toEqual({ id: expect.any(String), email: 'a@test.local', name: 'Ana', lastName: 'García López', role: 'PROFESOR', avatarId: null, bannerId: null, showcase: [], recoveryEmail: null, recoveryEmailVerified: false });
  });

  it('[7.1] contraseña incorrecta -> 401 (nunca 500), formato RFC 9457', async () => {
    await reg(base);
    const res = await ctx.http().post('/api/v1/auth/login').send({ email: base.email, password: 'incorrecta1' });
    expect(res.status).toBe(401);
    expect(res.headers['content-type']).toContain('application/problem+json');
    expect(res.body).toEqual(
      expect.objectContaining({ type: expect.stringContaining('https://inkluedu.mx/errores/'), title: expect.any(String), status: 401, detail: expect.any(String), code: 'INVALID_CREDENTIALS', errors: [] }),
    );
  });

  it('login con correo inexistente -> 401, y con cuerpo vacío -> 400 (no 500)', async () => {
    const r1 = await ctx.http().post('/api/v1/auth/login').send({ email: 'nadie@test.local', password: 'Password123' });
    expect(r1.status).toBe(401);
    const r2 = await ctx.http().post('/api/v1/auth/login').send({});
    expect(r2.status).toBe(400);
    expect(r2.body.errors.length).toBeGreaterThan(0);
  });

  it('[7.1] registro con role TUTOR -> 400; otros roles inventados también', async () => {
    const res = await reg({ ...base, role: 'TUTOR' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
    expect(res.body.errors[0].field).toBe('/role');
    expect((await reg({ ...base, email: 'b@test.local', role: 'ADMIN' })).status).toBe(400);
    expect(await ctx.prisma.user.count()).toBe(0);
  });

  it('contraseña corta -> 400; email repetido -> 409 (sin importar mayúsculas)', async () => {
    expect((await reg({ ...base, password: '1234567' })).status).toBe(400);
    expect((await reg(base)).status).toBe(201);
    const dup = await reg({ ...base, email: 'A@Test.Local' });
    expect(dup.status).toBe(409);
    expect(dup.body.code).toBe('EMAIL_TAKEN');
  });

  it('JWT lleva sub y role y dura 15 minutos', async () => {
    const res = await reg(base);
    const payload = JSON.parse(Buffer.from(res.body.accessToken.split('.')[1], 'base64url').toString());
    expect(payload.sub).toBe(res.body.user.id);
    expect(payload.role).toBe('PROFESOR');
    expect(payload.exp - payload.iat).toBe(900);
  });

  it('el refresh se guarda con hash (no en claro) y la contraseña con bcrypt', async () => {
    const res = await reg(base);
    const rows = await ctx.prisma.refreshToken.findMany();
    expect(rows).toHaveLength(1);
    expect(rows[0].tokenHash).not.toBe(res.body.refreshToken);
    expect(rows[0].tokenHash).not.toBe(createHash('sha256').update(res.body.refreshToken).digest('hex')); // HMAC con secreto
    const u = await ctx.prisma.user.findFirstOrThrow();
    expect(u.passwordHash).toMatch(/^\$2[aby]\$/);
  });

  it('refrescar rota el refresh: el anterior queda revocado y su reuso revoca la sesión', async () => {
    const r = await reg(base);
    const r2 = await ctx.http().post('/api/v1/auth/refrescar').send({ refreshToken: r.body.refreshToken });
    expect(r2.status).toBe(200);
    expect(Object.keys(r2.body).sort()).toEqual(['accessToken', 'refreshToken']);
    expect(r2.body.refreshToken).not.toBe(r.body.refreshToken);
    // reuso del viejo -> 401 y se revoca también el nuevo
    const reuse = await ctx.http().post('/api/v1/auth/refrescar').send({ refreshToken: r.body.refreshToken });
    expect(reuse.status).toBe(401);
    const r3 = await ctx.http().post('/api/v1/auth/refrescar').send({ refreshToken: r2.body.refreshToken });
    expect(r3.status).toBe(401);
  });

  it('logout revoca el refresh (204, idempotente)', async () => {
    const r = await reg(base);
    const out = await ctx.http().post('/api/v1/auth/logout').send({ refreshToken: r.body.refreshToken });
    expect(out.status).toBe(204);
    expect((await ctx.http().post('/api/v1/auth/refrescar').send({ refreshToken: r.body.refreshToken })).status).toBe(401);
    expect((await ctx.http().post('/api/v1/auth/logout').send({ refreshToken: r.body.refreshToken })).status).toBe(204);
  });

  it('refresh expirado -> 401', async () => {
    const r = await reg(base);
    await ctx.prisma.refreshToken.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await ctx.http().post('/api/v1/auth/refrescar').send({ refreshToken: r.body.refreshToken })).status).toBe(401);
  });

  it('rutas protegidas: sin token o con token basura -> 401', async () => {
    expect((await ctx.http().get('/api/v1/classrooms/mine')).status).toBe(401);
    expect((await ctx.http().get('/api/v1/classrooms/mine').set('Authorization', 'Bearer xxx')).status).toBe(401);
  });

  it('ruta inexistente responde problem+json 404', async () => {
    const res = await ctx.http().get('/api/v1/no-existe');
    expect(res.status).toBe(404);
    expect(res.headers['content-type']).toContain('application/problem+json');
    expect(res.body.code).toBe('NOT_FOUND');
  });
});
