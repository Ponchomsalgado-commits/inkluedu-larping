import { BadgesService } from '../src/badges/badges.service';
import { createTestApp, registrar, resetDb, TestCtx } from './helpers';

/**
 * Pruebas contra un almacenamiento S3 real (SeaweedFS del compose). Se omiten si no hay endpoint:
 *   S3_TEST_ENDPOINT=http://localhost:18333 S3_TEST_ACCESS_KEY=... S3_TEST_SECRET_KEY=... npm run test:e2e
 */
const endpoint = process.env.S3_TEST_ENDPOINT;
const suite = endpoint ? describe : describe.skip;

suite('Media sobre S3 real (SeaweedFS)', () => {
  let ctx: TestCtx;
  beforeAll(async () => {
    ctx = await createTestApp(undefined, {
      STORAGE_DRIVER: 's3',
      S3_ENDPOINT: endpoint!,
      S3_REGION: 'us-east-1',
      S3_BUCKET: `inkluedu-test-${Date.now()}`,
      S3_ACCESS_KEY: process.env.S3_TEST_ACCESS_KEY ?? '',
      S3_SECRET_KEY: process.env.S3_TEST_SECRET_KEY ?? '',
      S3_FORCE_PATH_STYLE: 'true',
    });
  });
  afterAll(() => ctx.app.close());
  beforeEach(() => resetDb(ctx.prisma, ctx.app.get(BadgesService)));

  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(4096, 9)]);

  it('health reporta storage=up (crea el bucket si no existe)', async () => {
    const r = await ctx.http().get('/api/v1/health');
    expect(r.body).toEqual({ status: 'ok', db: 'up', storage: 'up' });
  });

  it('upload multipart -> objeto en S3 -> URL firmada descarga los mismos bytes', async () => {
    const t = await registrar(ctx, 'PROFESOR');
    const up = await ctx.http().post('/api/v1/media/upload').set(t.auth).attach('file', png, 'dibujo.png');
    expect(up.status).toBe(201);
    expect(up.body.url).toContain(endpoint!.replace(/^https?:\/\//, ''));
    expect(up.body.url).toContain('X-Amz-Signature');
    const dl = await fetch(up.body.url);
    expect(dl.status).toBe(200);
    expect(Buffer.compare(Buffer.from(await dl.arrayBuffer()), png)).toBe(0);
    const sinFirma = await fetch(up.body.url.split('?')[0]);
    expect(sinFirma.status).toBeGreaterThanOrEqual(400); // nunca público
  });

  it('[M-31] URL prefirmada PUT directa a S3 + confirm con HeadObject y magic bytes', async () => {
    const t = await registrar(ctx, 'PROFESOR');
    const u = await ctx.http().post('/api/v1/media/upload-url').set(t.auth).send({ name: 'directo.png', sizeBytes: png.length });
    expect(u.status).toBe(201);
    const put = await fetch(u.body.uploadUrl, { method: 'PUT', headers: u.body.headers, body: png });
    expect(put.status).toBe(200);
    const c = await ctx.http().post(`/api/v1/media/${u.body.key}/confirm`).set(t.auth).send({ name: 'directo.png' });
    expect(c.status).toBe(201);
    expect(c.body).toMatchObject({ contentType: 'image/png', sizeBytes: png.length });
    // contenido falso -> 400 y objeto borrado
    const u2 = await ctx.http().post('/api/v1/media/upload-url').set(t.auth).send({ name: 'falso.png', sizeBytes: 20 });
    await fetch(u2.body.uploadUrl, { method: 'PUT', headers: u2.body.headers, body: Buffer.from('MZ no es png!!') });
    expect((await ctx.http().post(`/api/v1/media/${u2.body.key}/confirm`).set(t.auth).send({})).status).toBe(400);
  });
});
