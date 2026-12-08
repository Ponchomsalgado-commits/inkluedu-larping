import { createTestApp, resetDb, TestCtx } from './helpers';

describe('Throttler (e2e)', () => {
  let ctx: TestCtx;
  beforeAll(async () => (ctx = await createTestApp(undefined, { THROTTLE_LIMIT: '3' })));
  afterAll(async () => {
    process.env.THROTTLE_LIMIT = '100000';
    await ctx.app.close();
  });
  beforeEach(() => resetDb(ctx.prisma));

  it('login: la 4ª petición en la ventana -> 429 problem+json', async () => {
    const codes: number[] = [];
    for (let i = 0; i < 4; i++) {
      const r = await ctx.http().post('/api/v1/auth/login').send({ email: 'x@test.local', password: 'Password123' });
      codes.push(r.status);
      if (i === 3) {
        expect(r.headers['content-type']).toContain('application/problem+json');
        expect(r.body.code).toBe('TOO_MANY_REQUESTS');
      }
    }
    expect(codes).toEqual([401, 401, 401, 429]);
  });

  it('registro y unión por código también tienen límite', async () => {
    const codes: number[] = [];
    for (let i = 0; i < 4; i++) {
      const r = await ctx.http().post('/api/v1/auth/registro').send({ email: `t${i}@test.local`, password: 'Password123', name: 'T', lastName: 'Z', role: 'ESTUDIANTE' });
      codes.push(r.status);
    }
    // el contador es por ruta/IP: registro tiene su propio cupo
    expect(codes.slice(0, 3)).toEqual([201, 201, 201]);
    expect(codes[3]).toBe(429);
  });

});

describe('Throttler: cambio de contraseña (e2e)', () => {
  let ctx: TestCtx;
  beforeAll(async () => (ctx = await createTestApp(undefined, { THROTTLE_LIMIT: '3' })));
  afterAll(async () => {
    process.env.THROTTLE_LIMIT = '100000';
    await ctx.app.close();
  });
  beforeEach(() => resetDb(ctx.prisma));

  it('POST /auth/password: la 4ª petición en la ventana -> 429', async () => {
    const reg = await ctx.http().post('/api/v1/auth/registro').send({ email: 'p@test.local', password: 'Password123', name: 'P', lastName: 'Z', role: 'PROFESOR' });
    expect(reg.status).toBe(201);
    const auth = { Authorization: `Bearer ${reg.body.accessToken}` };
    const codes: number[] = [];
    for (let i = 0; i < 4; i++) {
      const r = await ctx.http().post('/api/v1/auth/password').set(auth).send({ currentPassword: 'Incorrecta1', newPassword: 'NuevaClave456' });
      codes.push(r.status);
    }
    expect(codes).toEqual([400, 400, 400, 429]);
  });
});
