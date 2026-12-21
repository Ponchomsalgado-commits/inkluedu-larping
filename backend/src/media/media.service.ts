import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { promises as fs } from 'node:fs';
import { badRequest, conflict, forbidden, notFound } from '../common/app-exception';
import { APP_CONFIG, AppConfig, MAX_UPLOAD_BYTES } from '../config';
import { PrismaService } from '../prisma/prisma.service';
import { ALLOWED, extensionDe, resolverTipo } from './file-type';
import { STORAGE, StorageService } from './storage/storage.service';

const SNIFF_BYTES = 4096;

@Injectable()
export class MediaService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(STORAGE) public readonly storage: StorageService,
    @Inject(APP_CONFIG) private readonly cfg: AppConfig,
  ) {}

  async urlFor(key: string) {
    return this.storage.getSignedUrl(key, this.cfg.signedUrlTtlSec);
  }

  private async toItem(m: { key: string; name: string; contentType: string; sizeBytes: bigint; createdAt: Date }) {
    return {
      key: m.key,
      name: m.name,
      contentType: m.contentType,
      sizeBytes: Number(m.sizeBytes),
      createdAt: m.createdAt.toISOString(),
      url: await this.urlFor(m.key),
    };
  }

  async list(ownerId: string) {
    const rows = await this.prisma.media.findMany({ where: { ownerId, deletedAt: null }, orderBy: { createdAt: 'desc' } });
    return Promise.all(rows.map((m) => this.toItem(m)));
  }

  /**
   * Renombra un archivo del profesor. El nombre vive en una sola fila, así que el cambio se ve en
   * todas las actividades y asignaciones que lo usan. Si el nombre nuevo no trae la extensión
   * original, se le agrega (para que se siga viendo el tipo de archivo).
   */
  async rename(ownerId: string, key: string, nombre: string) {
    const m = await this.prisma.media.findUnique({ where: { key } });
    if (!m || m.ownerId !== ownerId || m.deletedAt) throw notFound('El archivo no existe');
    let name = nombre.replace(/[\\/]/g, '_').replace(/\s+/g, ' ').trim();
    if (!name) throw badRequest('Escribe un nombre', [{ field: '/name', message: 'Requerido' }]);
    const ext = extensionDe(key);
    if (ext && extensionDe(name) !== ext) name = `${name.slice(0, 199 - ext.length)}.${ext}`;
    const row = await this.prisma.media.update({ where: { key }, data: { name: name.slice(0, 200) } });
    return this.toItem(row);
  }

  /**
   * Quita un archivo de «Mi material» (borrado suave). Las actividades y asignaciones que ya lo
   * incluyen lo conservan: la fila y el archivo siguen existiendo para ellas.
   */
  async remove(ownerId: string, key: string) {
    const m = await this.prisma.media.findUnique({ where: { key } });
    if (!m || m.ownerId !== ownerId || m.deletedAt) throw notFound('El archivo no existe');
    await this.prisma.media.update({ where: { key }, data: { deletedAt: new Date() } });
  }

  /** Material de una lista de claves con URL firmada reciente (el cliente no guarda URLs). */
  async describeKeys(keys: string[]) {
    if (keys.length === 0) return [];
    const rows = await this.prisma.media.findMany({ where: { key: { in: keys } } });
    const byKey = new Map(rows.map((r) => [r.key, r]));
    const out: { key: string; name: string; contentType: string; url: string }[] = [];
    for (const key of keys) {
      const m = byKey.get(key);
      if (!m) continue;
      out.push({ key, name: m.name, contentType: m.contentType, url: await this.urlFor(key) });
    }
    return out;
  }

  /**
   * URL firmada de la primera imagen de cada lista de claves (o null), con UNA sola consulta para
   * todas las listas (sin N+1). Respeta el orden de cada lista.
   */
  async firstImageUrls(keyLists: string[][]): Promise<(string | null)[]> {
    const all = [...new Set(keyLists.flat())];
    if (all.length === 0) return keyLists.map(() => null);
    const rows = await this.prisma.media.findMany({
      where: { key: { in: all }, contentType: { startsWith: 'image/' } },
      select: { key: true },
    });
    const images = new Set(rows.map((r) => r.key));
    return Promise.all(
      keyLists.map(async (keys) => {
        const k = keys.find((x) => images.has(x));
        return k ? this.urlFor(k) : null;
      }),
    );
  }

  /** Procesa un archivo ya escrito por Multer en disco: valida tipo real, lo sube y registra la fila. */
  async registerUpload(ownerId: string, file: Express.Multer.File) {
    try {
      if (!file || file.size <= 0) throw badRequest('Archivo vacío o ausente', [{ field: 'file', message: 'Requerido' }]);
      if (file.size > MAX_UPLOAD_BYTES) throw badRequest('El archivo supera 50 MB');
      const name = Buffer.from(file.originalname, 'latin1').toString('utf8').replace(/[\\/]/g, '_').slice(0, 200);
      const head = await readFileHead(file.path, SNIFF_BYTES);
      const tipo = resolverTipo(name, head);
      if ('error' in tipo) throw badRequest(tipo.error, [{ field: 'file', message: tipo.error }], 'UNSUPPORTED_FILE');
      const key = `${ownerId}_${randomUUID()}.${tipo.ext}`;
      await this.storage.putFile(key, file.path, tipo.contentType);
      const row = await this.prisma.media.create({
        data: { key, ownerId, name, contentType: tipo.contentType, sizeBytes: BigInt(file.size) },
      });
      const item = await this.toItem(row);
      return { key: item.key, name: item.name, contentType: item.contentType, sizeBytes: item.sizeBytes, url: item.url };
    } finally {
      if (file?.path) await fs.rm(file.path, { force: true });
    }
  }

  // ---- M-31: subida por URL prefirmada ----

  async createUploadUrl(ownerId: string, name: string, sizeBytes: number) {
    const ext = extensionDe(name);
    const rule = ALLOWED[ext];
    if (!rule) throw badRequest(`Formato no permitido (.${ext || 'sin extensión'})`, [{ field: 'name', message: 'Formato no permitido' }], 'UNSUPPORTED_FILE');
    const key = `${ownerId}_${randomUUID()}.${ext}`;
    const ttl = 600;
    const { url, headers } = await this.storage.createUploadUrl(key, rule.contentType, ttl);
    return { key, method: 'PUT', uploadUrl: url, headers, expiresIn: ttl };
  }

  /** Valida con HEAD + primeros bytes lo que el cliente subió directo al almacenamiento y registra la fila. */
  async confirm(ownerId: string, key: string, name?: string) {
    if (!key.startsWith(`${ownerId}_`)) throw forbidden('La clave no te pertenece');
    const existing = await this.prisma.media.findUnique({ where: { key } });
    if (existing) {
      if (existing.ownerId !== ownerId) throw forbidden('La clave no te pertenece');
      return this.toItem(existing);
    }
    const head = await this.storage.head(key);
    if (!head) throw notFound('El archivo no fue subido');
    if (head.size <= 0 || head.size > MAX_UPLOAD_BYTES) {
      await this.storage.delete(key);
      throw badRequest('Tamaño de archivo inválido (máx. 50 MB)');
    }
    const bytes = await this.storage.readHead(key, SNIFF_BYTES);
    const tipo = resolverTipo(key, bytes);
    if ('error' in tipo) {
      await this.storage.delete(key);
      throw badRequest(tipo.error, [{ field: 'key', message: tipo.error }], 'UNSUPPORTED_FILE');
    }
    try {
      const row = await this.prisma.media.create({
        data: { key, ownerId, name: (name ?? key).slice(0, 200), contentType: tipo.contentType, sizeBytes: BigInt(head.size) },
      });
      return this.toItem(row);
    } catch (e: any) {
      if (e?.code === 'P2002') throw conflict('El archivo ya fue confirmado');
      throw e;
    }
  }

  /** Comprueba que todas las claves existan y sean del profesor (para actividades). */
  async assertOwned(ownerId: string, keys: string[]) {
    if (keys.length === 0) return;
    const rows = await this.prisma.media.findMany({ where: { key: { in: keys }, ownerId }, select: { key: true } });
    const ok = new Set(rows.map((r) => r.key));
    const missing = keys.filter((k) => !ok.has(k));
    if (missing.length) {
      throw badRequest('Hay material que no existe o no te pertenece', missing.map((k) => ({ field: '/mediaKeys', message: `Clave desconocida: ${k}` })));
    }
  }
}

async function readFileHead(path: string, n: number) {
  const fh = await fs.open(path, 'r');
  try {
    const buf = Buffer.alloc(n);
    const { bytesRead } = await fh.read(buf, 0, n, 0);
    return buf.subarray(0, bytesRead);
  } finally {
    await fh.close();
  }
}
