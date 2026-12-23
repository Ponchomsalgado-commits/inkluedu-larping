import { STORAGE } from '../src/media/storage/storage.service';
import { buildOpenApi } from '../src/openapi';
import { createTestApp, TestCtx } from './helpers';

describe('Health y OpenAPI (e2e)', () => {
  describe('con dependencias sanas', () => {
    let ctx: TestCtx;
    beforeAll(async () => (ctx = await createTestApp()));
    afterAll(() => ctx.app.close());

    it('GET /health (público) -> { status, db, storage }', async () => {
      const res = await ctx.http().get('/api/v1/health');
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ status: 'ok', db: 'up', storage: 'up' });
    });

    it('el documento OpenAPI cubre todas las rutas del contrato', () => {
      const doc = buildOpenApi(ctx.app);
      const paths = Object.keys(doc.paths);
      for (const p of [
        '/auth/registro', '/auth/login', '/auth/refrescar', '/auth/logout',
        '/classrooms', '/classrooms/mine', '/classrooms/join', '/classrooms/{id}/members',
        '/classrooms/{id}/regenerate-code', '/classrooms/{id}/members/{studentId}', '/classrooms/{id}/progress',
        '/classrooms/{id}/badges-summary', '/templates', '/activities', '/activities/{id}',
        '/activities/{id}/archive', '/media', '/media/upload', '/assignments', '/assignments/me',
        '/assignments/{id}/play', '/attempts', '/students/me/badges', '/health',
        '/auth/password', '/classrooms/{id}/overview', '/classrooms/{id}/classmates/{studentId}', '/classrooms/{id}/membership', '/students/me/badges/all',
        '/activities/{id}/unarchive', '/activities/{id}/duplicate', '/assignments/bulk', '/assignments/{id}/practice',
      ]) {
        expect(paths).toContain(p);
      }
      expect(doc.components?.schemas).toHaveProperty('ResultadoIntentoDto');
      expect(doc.components?.schemas).toHaveProperty('PlayDto');
    });
  });

  describe('con almacenamiento caído', () => {
    let ctx: TestCtx;
    beforeAll(async () => {
      ctx = await createTestApp((b) =>
        b.overrideProvider(STORAGE).useValue({ driver: 'local', ping: async () => false }),
      );
    });
    afterAll(() => ctx.app.close());

    it('responde 503 con storage=down y db=up', async () => {
      const res = await ctx.http().get('/api/v1/health');
      expect(res.status).toBe(503);
      expect(res.body).toEqual({ status: 'error', db: 'up', storage: 'down' });
    });
  });
});
