import { createHmac, timingSafeEqual } from 'node:crypto';
import { createReadStream, createWriteStream, promises as fs } from 'node:fs';
import { join, resolve } from 'node:path';
import type { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { Transform } from 'node:stream';
import { AppConfig } from '../../config';
import { StorageService } from './storage.service';

const KEY_RE = /^[A-Za-z0-9_.-]+$/;

/** Driver en disco con URLs firmadas HMAC servidas por MediaController (/media/file). */
export class LocalStorageService implements StorageService {
  readonly driver = 'local' as const;
  private readonly dir: string;

  constructor(private readonly cfg: AppConfig) {
    this.dir = resolve(cfg.localStorageDir);
  }

  private pathOf(key: string) {
    if (!KEY_RE.test(key)) throw new Error('Clave de objeto inválida');
    return join(this.dir, key);
  }

  async putFile(key: string, filePath: string, _contentType: string) {
    await fs.mkdir(this.dir, { recursive: true });
    await fs.copyFile(filePath, this.pathOf(key));
  }

  /** Escribe un flujo con tope de tamaño (subida por URL firmada local). */
  async putStream(key: string, input: Readable, maxBytes: number) {
    await fs.mkdir(this.dir, { recursive: true });
    let n = 0;
    const limiter = new Transform({
      transform(chunk, _enc, cb) {
        n += chunk.length;
        if (n > maxBytes) return cb(new Error('too_large'));
        cb(null, chunk);
      },
    });
    const target = this.pathOf(key);
    try {
      await pipeline(input, limiter, createWriteStream(target));
    } catch (e) {
      await fs.rm(target, { force: true });
      throw e;
    }
  }

  sign(op: 'GET' | 'PUT', key: string, exp: number) {
    return createHmac('sha256', this.cfg.jwtSecret).update(`${op}:${key}:${exp}`).digest('hex');
  }

  verify(op: 'GET' | 'PUT', key: string, exp: number, sig: string) {
    if (!Number.isFinite(exp) || exp * 1000 < Date.now() || !KEY_RE.test(key)) return false;
    const expected = Buffer.from(this.sign(op, key, exp));
    const given = Buffer.from(sig ?? '');
    return expected.length === given.length && timingSafeEqual(expected, given);
  }

  private urlFor(op: 'GET' | 'PUT', key: string, ttlSec: number) {
    const exp = Math.floor(Date.now() / 1000) + ttlSec;
    return `${this.cfg.publicBaseUrl}/api/v1/media/file?key=${encodeURIComponent(key)}&exp=${exp}&sig=${this.sign(op, key, exp)}`;
  }

  async getSignedUrl(key: string, ttlSec: number) {
    return this.urlFor('GET', key, ttlSec);
  }

  async createUploadUrl(key: string, _contentType: string, ttlSec: number) {
    return { url: this.urlFor('PUT', key, ttlSec), headers: {} };
  }

  async putBuffer(key: string, data: Buffer, _contentType: string) {
    await fs.mkdir(this.dir, { recursive: true });
    await fs.writeFile(this.pathOf(key), data);
  }

  async readAll(key: string) {
    return fs.readFile(this.pathOf(key));
  }

  openRead(key: string) {
    return createReadStream(this.pathOf(key));
  }

  async head(key: string) {
    try {
      return { size: (await fs.stat(this.pathOf(key))).size };
    } catch {
      return null;
    }
  }

  async readHead(key: string, bytes: number) {
    const fh = await fs.open(this.pathOf(key), 'r');
    try {
      const buf = Buffer.alloc(bytes);
      const { bytesRead } = await fh.read(buf, 0, bytes, 0);
      return buf.subarray(0, bytesRead);
    } finally {
      await fh.close();
    }
  }

  async delete(key: string) {
    await fs.rm(this.pathOf(key), { force: true });
  }

  async ping() {
    try {
      await fs.mkdir(this.dir, { recursive: true });
      await fs.access(this.dir);
      return true;
    } catch {
      return false;
    }
  }
}
