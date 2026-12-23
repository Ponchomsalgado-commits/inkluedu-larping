import { BadgesService } from '../src/badges/badges.service';
import { AuthService } from '../src/auth/auth.service';
import { InMemoryMailService } from '../src/mail/mail.providers';
import { MAIL_SERVICE } from '../src/mail/mail.service';
import { Actor, createTestApp, registrar, resetDb, TestCtx } from './helpers';

const API = '/api/v1/auth';

describe('Correo de recuperación y "olvidé mi contraseña" (e2e)', () => {
  let ctx: TestCtx;
  let mail: InMemoryMailService;
  let auth: AuthService;
  beforeAll(async () => {
    ctx = await createTestApp();
    mail = ctx.app.get<InMemoryMailService>(MAIL_SERVICE);
    auth = ctx.app.get(AuthService);
  });
  afterAll(() => ctx.app.close());
  beforeEach(async () => {
    await resetDb(ctx.prisma, ctx.app.get(BadgesService));
    mail.outbox.length = 0;
    mail.failNext = false;
  });

  const put = (u: Actor, email: unknown, currentPassword: unknown = 'Password123') => ctx.http().put(`${API}/recovery-email`).set(u.auth).send({ email, currentPassword });
  const verify = (u: Actor, code: unknown) => ctx.http().post(`${API}/recovery-email/verify`).set(u.auth).send({ code });
  const forgot = async (email: unknown) => {
    const r = await ctx.http().post(`${API}/forgot`).send({ email });
    await auth.whenIdle();
    return r;
  };
  const reset = (email: unknown, code: unknown, newPassword = 'NuevaClave456') => ctx.http().post(`${API}/reset`).send({ email, code, newPassword });
  const login = (email: string, password: string) => ctx.http().post(`${API}/login`).send({ email, password });

  /** Deja al usuario con un correo de recuperación verificado. */
  async function enlazar(u: Actor, rec = `rec-${u.email}`) {
    expect((await put(u, rec)).status).toBe(200);
    const code = mail.lastCode(rec)!;
    expect((await verify(u, code)).status).toBe(200);
    mail.outbox.length = 0;
    return rec;
  }

  describe('PUT /auth/recovery-email', () => {
    it('guarda el correo (normalizado), lo deja sin verificar y envía un código de 6 dígitos', async () => {
      const u = await registrar(ctx, 'ESTUDIANTE');
      const res = await put(u, '  Maria.Lopez@Correo.MX ');
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ recoveryEmail: 'ma***@correo.mx', recoveryEmailVerified: false });
      expect(mail.lastCode('maria.lopez@correo.mx')).toMatch(/^\d{6}$/);
      const row = await ctx.prisma.user.findUniqueOrThrow({ where: { id: u.id } });
      expect(row.recoveryEmail).toBe('maria.lopez@correo.mx');
      expect(row.recoveryEmailVerifiedAt).toBeNull();
    });
    it('el código no se guarda en claro', async () => {
      const u = await registrar(ctx, 'PROFESOR');
      await put(u, 'rec@correo.mx');
      const code = mail.lastCode('rec@correo.mx')!;
      const rows = await ctx.prisma.emailCode.findMany();
      expect(rows).toHaveLength(1);
      expect(rows[0].codeHash).toMatch(/^[0-9a-f]{64}$/);
      expect(rows[0].codeHash).not.toContain(code);
    });
    it('400: formato inválido, más de 254 caracteres, vacío o igual al correo de acceso', async () => {
      const u = await registrar(ctx, 'ESTUDIANTE');
      expect((await put(u, 'no-es-correo')).status).toBe(400);
      expect((await put(u, `${'a'.repeat(250)}@x.mx`)).status).toBe(400);
      expect((await put(u, '')).status).toBe(400);
      expect((await put(u, undefined)).status).toBe(400);
      const igual = await put(u, u.email.toUpperCase());
      expect(igual.status).toBe(400);
      expect(igual.body.code).toBe('RECOVERY_SAME_AS_LOGIN');
      expect(mail.outbox).toHaveLength(0);
    });
    it('exige la contraseña actual: incorrecta -> 400 WRONG_PASSWORD, ausente o no texto -> 400, y no se guarda ni se envía nada', async () => {
      const u = await registrar(ctx, 'ESTUDIANTE');
      const mala = await put(u, 'rec@correo.mx', 'OtraClave999');
      expect(mala.status).toBe(400);
      expect(mala.body.code).toBe('WRONG_PASSWORD');
      expect((await put(u, 'rec@correo.mx', null)).status).toBe(400);
      expect((await put(u, 'rec@correo.mx', '')).status).toBe(400);
      expect((await put(u, 'rec@correo.mx', 123)).status).toBe(400);
      expect(mail.outbox).toHaveLength(0);
      const row = await ctx.prisma.user.findUniqueOrThrow({ where: { id: u.id } });
      expect(row.recoveryEmail).toBeNull();
      expect(await ctx.prisma.emailCode.count()).toBe(0);
    });
    it('cambiar un correo ya verificado también exige la contraseña y, si falla, conserva el anterior', async () => {
      const u = await registrar(ctx, 'ESTUDIANTE');
      const rec = await enlazar(u);
      expect((await put(u, 'otro@correo.mx', 'mala-clave')).status).toBe(400);
      const row = await ctx.prisma.user.findUniqueOrThrow({ where: { id: u.id } });
      expect(row.recoveryEmail).toBe(rec);
      expect(row.recoveryEmailVerifiedAt).not.toBeNull();
    });
    it('sin token -> 401, en los dos endpoints autenticados', async () => {
      expect((await ctx.http().put(`${API}/recovery-email`).send({ email: 'a@b.mx' })).status).toBe(401);
      expect((await ctx.http().post(`${API}/recovery-email/verify`).send({ code: '123456' })).status).toBe(401);
    });
    it('repetir con el mismo correo pendiente reenvía y el código anterior deja de servir', async () => {
      const u = await registrar(ctx, 'ESTUDIANTE');
      await put(u, 'rec@correo.mx');
      const viejo = mail.lastCode('rec@correo.mx')!;
      await put(u, 'rec@correo.mx');
      const nuevo = mail.lastCode('rec@correo.mx')!;
      expect(mail.outbox).toHaveLength(2);
      if (viejo !== nuevo) expect((await verify(u, viejo)).status).toBe(400);
      expect((await verify(u, nuevo)).status).toBe(200);
    });
    it('fallo del proveedor -> 503 controlado y sin código huérfano; luego se puede reintentar', async () => {
      const u = await registrar(ctx, 'ESTUDIANTE');
      mail.failNext = true;
      const res = await put(u, 'rec@correo.mx');
      expect(res.status).toBe(503);
      expect(res.body.code).toBe('MAIL_UNAVAILABLE');
      expect(JSON.stringify(res.body)).not.toMatch(/stack|nodemailer|smtp/i);
      expect(await ctx.prisma.emailCode.count()).toBe(0);
      expect((await put(u, 'rec@correo.mx')).status).toBe(200);
    });
    it('PROFESOR y ESTUDIANTE pueden usarlo', async () => {
      for (const role of ['PROFESOR', 'ESTUDIANTE'] as const) {
        const u = await registrar(ctx, role);
        expect((await put(u, `rec-${role}@correo.mx`)).status).toBe(200);
      }
    });
    it('varias cuentas pueden compartir el mismo correo de recuperación (p. ej. el de la familia)', async () => {
      const a = await registrar(ctx, 'ESTUDIANTE');
      const b = await registrar(ctx, 'ESTUDIANTE');
      expect((await put(a, 'familia@correo.mx')).status).toBe(200);
      expect((await put(b, 'familia@correo.mx')).status).toBe(200);
    });
  });

  describe('POST /auth/recovery-email/verify', () => {
    it('código correcto verifica y /profile/me lo refleja enmascarado', async () => {
      const u = await registrar(ctx, 'ESTUDIANTE');
      await put(u, 'rec@correo.mx');
      const res = await verify(u, mail.lastCode('rec@correo.mx'));
      expect(res.body).toEqual({ recoveryEmail: 're***@correo.mx', recoveryEmailVerified: true });
      const me = await ctx.http().get('/api/v1/profile/me').set(u.auth);
      expect(me.body).toMatchObject({ recoveryEmail: 're***@correo.mx', recoveryEmailVerified: true });
    });
    it('400 INVALID_CODE: incorrecto, con formato raro, sin correo pendiente', async () => {
      const u = await registrar(ctx, 'ESTUDIANTE');
      expect((await verify(u, '123456')).body.code).toBe('INVALID_CODE'); // aún no hay correo
      await put(u, 'rec@correo.mx');
      const code = mail.lastCode('rec@correo.mx')!;
      const mal = code === '000000' ? '000001' : '000000';
      expect((await verify(u, mal)).body.code).toBe('INVALID_CODE');
      for (const raro of ['12345', '1234567', 'abcdef', '12 456', ' 123456', 123456, null]) {
        expect((await verify(u, raro)).status).toBe(400);
      }
    });
    it('tras 5 intentos fallidos el código queda invalidado aunque luego sea el correcto', async () => {
      const u = await registrar(ctx, 'ESTUDIANTE');
      await put(u, 'rec@correo.mx');
      const code = mail.lastCode('rec@correo.mx')!;
      const mal = code === '000000' ? '000001' : '000000';
      for (let i = 0; i < 5; i++) expect((await verify(u, mal)).status).toBe(400);
      expect((await verify(u, code)).status).toBe(400);
    });
    it('código expirado (reloj +15 min) -> 400', async () => {
      const u = await registrar(ctx, 'ESTUDIANTE');
      await put(u, 'rec@correo.mx');
      const code = mail.lastCode('rec@correo.mx')!;
      await ctx.prisma.emailCode.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
      expect((await verify(u, code)).status).toBe(400);
    });
    it('un código ya usado no se puede reutilizar y el de otra cuenta no sirve', async () => {
      const a = await registrar(ctx, 'ESTUDIANTE');
      const b = await registrar(ctx, 'ESTUDIANTE');
      await put(a, 'a@correo.mx');
      await put(b, 'b@correo.mx');
      const codeA = mail.lastCode('a@correo.mx')!;
      if (codeA !== mail.lastCode('b@correo.mx')) expect((await verify(b, codeA)).status).toBe(400);
      expect((await verify(a, codeA)).status).toBe(200);
      await ctx.prisma.user.update({ where: { id: a.id }, data: { recoveryEmailVerifiedAt: null } });
      expect((await verify(a, codeA)).status).toBe(400);
    });
    it('cambiar el correo lo vuelve a "sin verificar"; el código del correo anterior no sirve', async () => {
      const u = await registrar(ctx, 'ESTUDIANTE');
      await put(u, 'uno@correo.mx');
      const viejo = mail.lastCode('uno@correo.mx')!;
      await put(u, 'dos@correo.mx');
      const nuevo = mail.lastCode('dos@correo.mx')!;
      if (viejo !== nuevo) expect((await verify(u, viejo)).status).toBe(400);
      expect((await verify(u, nuevo)).body.recoveryEmailVerified).toBe(true);
      await put(u, 'tres@correo.mx');
      const me = await ctx.http().get('/api/v1/profile/me').set(u.auth);
      expect(me.body.recoveryEmailVerified).toBe(false);
    });
    it('límite de códigos pedidos por hora -> 429', async () => {
      const u = await registrar(ctx, 'ESTUDIANTE');
      for (let i = 0; i < 5; i++) expect((await put(u, 'rec@correo.mx')).status).toBe(200);
      const res = await put(u, 'rec@correo.mx');
      expect(res.status).toBe(429);
      expect(res.body.code).toBe('TOO_MANY_REQUESTS');
    });
  });

  describe('privacidad', () => {
    it('el correo de recuperación nunca aparece en la vista de profesor ni de compañeros', async () => {
      const prof = await registrar(ctx, 'PROFESOR');
      const alumno = await registrar(ctx, 'ESTUDIANTE');
      const otro = await registrar(ctx, 'ESTUDIANTE');
      await enlazar(alumno, 'secreto-familiar@correo.mx');
      const sala = await ctx.http().post('/api/v1/classrooms').set(prof.auth).send({ name: 'Sala', type: 'GRUPO' });
      const code = sala.body.joinCode;
      for (const a of [alumno, otro]) await ctx.http().post('/api/v1/classrooms/join').set(a.auth).send({ joinCode: code });
      const miembros = await ctx.http().get(`/api/v1/classrooms/${sala.body.id}/members`).set(prof.auth);
      const overview = await ctx.http().get(`/api/v1/classrooms/${sala.body.id}/overview`).set(otro.auth);
      for (const r of [miembros, overview, sala]) expect(JSON.stringify(r.body)).not.toMatch(/secreto-familiar|recovery/i);
    });
  });

  describe('POST /auth/forgot', () => {
    it('cuenta con correo verificado: 204 y llega un código a ese correo', async () => {
      const u = await registrar(ctx, 'ESTUDIANTE');
      const rec = await enlazar(u);
      const res = await forgot(u.email);
      expect(res.status).toBe(204);
      expect(res.text).toBe('');
      expect(mail.outbox.map((m) => m.to)).toEqual([rec]);
      expect(mail.lastCode(rec)).toMatch(/^\d{6}$/);
    });
    it('sin enumeración: inexistente, sin correo de recuperación, sin verificar o formato raro dan el mismo 204 y no envían nada', async () => {
      const sin = await registrar(ctx, 'ESTUDIANTE');
      const pendiente = await registrar(ctx, 'ESTUDIANTE');
      await put(pendiente, 'pendiente@correo.mx');
      mail.outbox.length = 0;
      const resp = [];
      for (const e of ['nadie@test.local', sin.email, pendiente.email, 'NADIE@TEST.LOCAL ']) resp.push(await forgot(e));
      for (const r of resp) {
        expect(r.status).toBe(204);
        expect(r.text).toBe('');
      }
      expect(mail.outbox).toHaveLength(0);
    });
    it('formato de correo inválido -> 400 de validación (igual para cualquiera, no revela cuentas)', async () => {
      expect((await forgot('no-es-correo')).status).toBe(400);
      expect((await ctx.http().post(`${API}/forgot`).send({})).status).toBe(400);
    });
    it('el correo de acceso también se normaliza (mayúsculas y espacios)', async () => {
      const u = await registrar(ctx, 'ESTUDIANTE');
      const rec = await enlazar(u);
      await forgot(`  ${u.email.toUpperCase()} `);
      expect(mail.lastCode(rec)).toBeDefined();
    });
    it('fallo del proveedor: sigue siendo 204, no filtra nada y no deja un código huérfano', async () => {
      const u = await registrar(ctx, 'ESTUDIANTE');
      await enlazar(u);
      mail.failNext = true;
      const res = await forgot(u.email);
      expect(res.status).toBe(204);
      expect(await ctx.prisma.emailCode.count({ where: { purpose: 'RESET_PASSWORD' } })).toBe(0);
      expect((await forgot(u.email)).status).toBe(204);
      expect(mail.outbox).toHaveLength(1);
    });
    it('tope de códigos por cuenta: pasado el límite sigue respondiendo 204 pero ya no envía', async () => {
      const u = await registrar(ctx, 'ESTUDIANTE');
      await enlazar(u);
      for (let i = 0; i < 7; i++) expect((await forgot(u.email)).status).toBe(204);
      expect(mail.outbox).toHaveLength(5);
    });
  });

  describe('POST /auth/reset', () => {
    it('con el código correcto cambia la contraseña, revoca TODAS las sesiones y el código no se reutiliza', async () => {
      const u = await registrar(ctx, 'ESTUDIANTE');
      const rec = await enlazar(u);
      const segunda = (await login(u.email, 'Password123')).body; // otra sesión del teléfono
      await forgot(u.email);
      const code = mail.lastCode(rec)!;
      const res = await reset(u.email, code);
      expect(res.status).toBe(204);
      expect((await login(u.email, 'Password123')).status).toBe(401);
      expect((await login(u.email, 'NuevaClave456')).status).toBe(200);
      for (const t of [u.refreshToken, segunda.refreshToken]) {
        expect((await ctx.http().post(`${API}/refrescar`).send({ refreshToken: t })).status).toBe(401);
      }
      expect((await reset(u.email, code, 'OtraClave789')).status).toBe(400);
    });
    it('400 INVALID_CODE: incorrecto, cuenta inexistente, sin correo verificado; misma respuesta en todos', async () => {
      const u = await registrar(ctx, 'ESTUDIANTE');
      const sin = await registrar(ctx, 'ESTUDIANTE');
      const rec = await enlazar(u);
      await forgot(u.email);
      const code = mail.lastCode(rec)!;
      const mal = code === '000000' ? '000001' : '000000';
      const rs = [await reset(u.email, mal), await reset('nadie@test.local', code), await reset(sin.email, code)];
      for (const r of rs) {
        expect(r.status).toBe(400);
        expect(r.body.code).toBe('INVALID_CODE');
      }
      expect((await login(u.email, 'Password123')).status).toBe(200);
    });
    it('tras 5 intentos fallidos el código queda invalidado', async () => {
      const u = await registrar(ctx, 'ESTUDIANTE');
      const rec = await enlazar(u);
      await forgot(u.email);
      const code = mail.lastCode(rec)!;
      const mal = code === '000000' ? '000001' : '000000';
      for (let i = 0; i < 5; i++) expect((await reset(u.email, mal)).status).toBe(400);
      expect((await reset(u.email, code)).status).toBe(400);
    });
    it('código expirado -> 400', async () => {
      const u = await registrar(ctx, 'ESTUDIANTE');
      const rec = await enlazar(u);
      await forgot(u.email);
      const code = mail.lastCode(rec)!;
      await ctx.prisma.emailCode.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
      expect((await reset(u.email, code)).status).toBe(400);
    });
    it('un código de verificación (VERIFY) no sirve para restablecer', async () => {
      const u = await registrar(ctx, 'ESTUDIANTE');
      await put(u, 'rec@correo.mx');
      const code = mail.lastCode('rec@correo.mx')!;
      await verify(u, code);
      expect((await reset(u.email, code)).status).toBe(400);
    });
    it('pedir un código nuevo invalida el anterior', async () => {
      const u = await registrar(ctx, 'ESTUDIANTE');
      const rec = await enlazar(u);
      await forgot(u.email);
      const viejo = mail.lastCode(rec)!;
      await forgot(u.email);
      const nuevo = mail.lastCode(rec)!;
      if (viejo !== nuevo) expect((await reset(u.email, viejo)).status).toBe(400);
      expect((await reset(u.email, nuevo)).status).toBe(204);
    });
    it('contraseña menor a 8 o mayor a 72 -> 400 y el código sigue vigente', async () => {
      const u = await registrar(ctx, 'ESTUDIANTE');
      const rec = await enlazar(u);
      await forgot(u.email);
      const code = mail.lastCode(rec)!;
      expect((await reset(u.email, code, '1234567')).status).toBe(400);
      expect((await reset(u.email, code, 'a'.repeat(73))).status).toBe(400);
      expect((await reset(u.email, code)).status).toBe(204);
    });
    it('si cambia el correo de recuperación después de pedir el código, el código ya no sirve', async () => {
      const u = await registrar(ctx, 'ESTUDIANTE');
      const rec = await enlazar(u);
      await forgot(u.email);
      const code = mail.lastCode(rec)!;
      await put(u, 'nuevo@correo.mx'); // vuelve a "sin verificar"
      expect((await reset(u.email, code)).status).toBe(400);
    });
    it('cuerpo incompleto o código con formato raro -> 400', async () => {
      expect((await ctx.http().post(`${API}/reset`).send({})).status).toBe(400);
      expect((await reset('a@b.mx', 'abc123')).status).toBe(400);
    });
  });
});

describe('Límite de peticiones en rutas de correo (e2e)', () => {
  let ctx: TestCtx;
  beforeAll(async () => (ctx = await createTestApp(undefined, { THROTTLE_LIMIT: '4' })));
  afterAll(async () => {
    process.env.THROTTLE_LIMIT = '100000';
    await ctx.app.close();
  });
  beforeEach(() => resetDb(ctx.prisma));

  it('forgot y reset: límite estricto (la mitad del general) por IP -> 429 problem+json', async () => {
    const codes: number[] = [];
    for (let i = 0; i < 3; i++) codes.push((await ctx.http().post('/api/v1/auth/forgot').send({ email: 'x@test.local' })).status);
    expect(codes).toEqual([204, 204, 429]);
    const r = await ctx.http().post('/api/v1/auth/reset').send({ email: 'x@test.local', code: '123456', newPassword: 'Password123' });
    expect(r.status).toBe(400); // la ruta reset tiene su propio cupo
  });
});
