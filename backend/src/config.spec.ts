import { loadConfig } from './config';

describe('configuración', () => {
  it('en producción exige secretos JWT de al menos 16 caracteres', () => {
    expect(() => loadConfig({ NODE_ENV: 'production' } as any)).toThrow(/JWT_SECRET/);
    expect(() => loadConfig({ NODE_ENV: 'production', JWT_SECRET: 'a'.repeat(16), JWT_REFRESH_SECRET: 'b'.repeat(16) } as any)).not.toThrow();
  });
  it('valores por defecto y lectura de S3', () => {
    const c = loadConfig({ S3_ENDPOINT: 'http://storage:8333', S3_FORCE_PATH_STYLE: 'false', PORT: '4000' } as any);
    expect(c.port).toBe(4000);
    expect(c.accessTtl).toBe('15m');
    expect(c.storageDriver).toBe('s3');
    expect(c.s3).toMatchObject({ endpoint: 'http://storage:8333', forcePathStyle: false, bucket: 'inkluedu-material' });
    expect(loadConfig({ STORAGE_DRIVER: 'local' } as any).storageDriver).toBe('local');
  });
});
