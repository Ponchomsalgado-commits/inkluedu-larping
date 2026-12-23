import { Logger } from '@nestjs/common';

/** Configuración tipada leída del entorno (con valores por defecto de desarrollo). */
export interface AppConfig {
  nodeEnv: string;
  port: number;
  jwtSecret: string;
  jwtRefreshSecret: string;
  accessTtl: string;
  refreshTtlDays: number;
  bcryptRounds: number;
  throttleLimit: number;
  throttleTtlMs: number;
  storageDriver: 's3' | 'local';
  localStorageDir: string;
  uploadTmpDir: string;
  publicBaseUrl: string;
  signedUrlTtlSec: number;
  /** Carpeta con las fotos y banners de perfil (las sube el desarrollador, no los usuarios). */
  profileAssetsDir: string;
  avatarSlots: number;
  bannerSlots: number;
  /** Correo saliente (SMTP). Sin `host` se usa el transporte de consola/memoria (nunca en producción). */
  mail: {
    host?: string;
    port: number;
    user?: string;
    pass?: string;
    from: string;
    /** TLS implícito (puerto 465). Con false se usa STARTTLS si el servidor lo ofrece. */
    secure: boolean;
  };
  s3: {
    endpoint?: string;
    publicEndpoint?: string;
    region: string;
    bucket: string;
    accessKey?: string;
    secretKey?: string;
    forcePathStyle: boolean;
  };
}

const num = (v: string | undefined, d: number) => {
  const n = Number(v);
  return v !== undefined && v !== '' && Number.isFinite(n) ? n : d;
};

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const nodeEnv = env.NODE_ENV ?? 'development';
  const prod = nodeEnv === 'production';
  const jwtSecret = env.JWT_SECRET || '';
  const jwtRefreshSecret = env.JWT_REFRESH_SECRET || '';
  if (prod && (jwtSecret.length < 16 || jwtRefreshSecret.length < 16)) {
    throw new Error('JWT_SECRET y JWT_REFRESH_SECRET son obligatorios (min. 16 caracteres) en producción');
  }
  if (!jwtSecret) new Logger('Config').warn('JWT_SECRET no definido: usando valor de desarrollo');
  const driver = (env.STORAGE_DRIVER ?? 's3') === 'local' ? 'local' : 's3';
  return {
    nodeEnv,
    port: num(env.PORT, 3000),
    jwtSecret: jwtSecret || 'dev-only-jwt-secret-change-me',
    jwtRefreshSecret: jwtRefreshSecret || 'dev-only-refresh-secret-change-me',
    accessTtl: env.JWT_ACCESS_TTL ?? '15m',
    refreshTtlDays: num(env.REFRESH_TTL_DAYS, 30),
    bcryptRounds: num(env.BCRYPT_ROUNDS, 10),
    throttleLimit: num(env.THROTTLE_LIMIT, 10),
    throttleTtlMs: num(env.THROTTLE_TTL_MS, 60_000),
    storageDriver: driver,
    localStorageDir: env.STORAGE_LOCAL_DIR ?? './uploads',
    uploadTmpDir: env.UPLOAD_TMP_DIR ?? '',
    publicBaseUrl: (env.PUBLIC_BASE_URL ?? `http://localhost:${num(env.PORT, 3000)}`).replace(/\/$/, ''),
    signedUrlTtlSec: num(env.SIGNED_URL_TTL_SEC, 600),
    profileAssetsDir: env.PERFIL_ASSETS_DIR || './assets/perfil',
    avatarSlots: Math.min(99, Math.max(0, num(env.PERFIL_AVATARES, 34))),
    bannerSlots: Math.min(99, Math.max(0, num(env.PERFIL_BANNERS, 9))),
    mail: {
      host: env.MAIL_HOST || undefined,
      port: num(env.MAIL_PORT, 587),
      user: env.MAIL_USER || undefined,
      pass: env.MAIL_PASS || undefined,
      from: env.MAIL_FROM || 'Inkluedu <no-responder@inkluedu.local>',
      secure: env.MAIL_SECURE ? env.MAIL_SECURE === 'true' : num(env.MAIL_PORT, 587) === 465,
    },
    s3: {
      endpoint: env.S3_ENDPOINT || undefined,
      publicEndpoint: env.S3_PUBLIC_ENDPOINT || undefined,
      region: env.S3_REGION ?? 'us-east-1',
      bucket: env.S3_BUCKET ?? 'inkluedu-material',
      accessKey: env.S3_ACCESS_KEY || undefined,
      secretKey: env.S3_SECRET_KEY || undefined,
      forcePathStyle: (env.S3_FORCE_PATH_STYLE ?? 'true') !== 'false',
    },
  };
}

export const APP_CONFIG = 'APP_CONFIG';
export const PASSWORD_MIN_LENGTH = Number(process.env.PASSWORD_MIN_LENGTH) || 8;
export const MAX_UPLOAD_BYTES = 52_428_800; // 50 MB
