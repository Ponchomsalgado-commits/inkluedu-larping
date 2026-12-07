import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

process.env.DATABASE_URL ??= 'postgresql://inklu:inklu@localhost:55432/inkluedu_test';
process.env.NODE_ENV = 'test';
process.env.STORAGE_DRIVER = 'local';
process.env.JWT_SECRET = 'test-jwt-secret-0123456789';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-0123456789';
process.env.BCRYPT_ROUNDS = '4';
process.env.THROTTLE_LIMIT = '100000';
process.env.PUBLIC_BASE_URL = 'http://localhost:3000';
process.env.STORAGE_LOCAL_DIR ??= mkdtempSync(join(tmpdir(), 'inklu-storage-'));
process.env.UPLOAD_TMP_DIR ??= mkdtempSync(join(tmpdir(), 'inklu-tmp-'));
