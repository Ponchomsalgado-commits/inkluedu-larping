import { Inject, Injectable } from '@nestjs/common';
import { existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { APP_CONFIG, AppConfig } from '../config';

export type CatalogKind = 'AVATAR' | 'BANNER';

export interface CatalogItem {
  id: string;
  kind: CatalogKind;
  label: string;
  /** false = el espacio existe pero el desarrollador aún no subió la imagen. */
  available: boolean;
  /** Marca de versión (mtime) para evitar caché al reemplazar el archivo. */
  version: number | null;
}

const EXTENSIONES: Record<string, string> = { png: 'image/png', webp: 'image/webp', jpg: 'image/jpeg', jpeg: 'image/jpeg' };
const ID = /^(avatar|banner)-(\d{2})$/;

const CARPETA: Record<CatalogKind, string> = { AVATAR: 'avatares', BANNER: 'banners' };
const PREFIJO: Record<CatalogKind, string> = { AVATAR: 'avatar', BANNER: 'banner' };

/**
 * Catálogo de fotos y banners de perfil. Se lee del disco en cada petición (son ~30 `stat`):
 * así, copiar un archivo nuevo basta para que aparezca, sin reiniciar. Los alumnos solo ELIGEN
 * ids de este catálogo; no existe ninguna ruta para subir imágenes.
 */
@Injectable()
export class ProfileCatalogService {
  constructor(@Inject(APP_CONFIG) private readonly cfg: AppConfig) {}

  private slots(kind: CatalogKind) {
    return kind === 'AVATAR' ? this.cfg.avatarSlots : this.cfg.bannerSlots;
  }

  /** Solo ids con forma válida y dentro del número de espacios: nunca llega texto libre al disco. */
  parseId(id: string): { kind: CatalogKind; n: number } | null {
    const m = ID.exec(id);
    if (!m) return null;
    const kind: CatalogKind = m[1] === 'avatar' ? 'AVATAR' : 'BANNER';
    const n = Number(m[2]);
    return n >= 1 && n <= this.slots(kind) ? { kind, n } : null;
  }

  private file(kind: CatalogKind, n: number): { path: string; contentType: string; version: number } | null {
    const base = `${PREFIJO[kind]}-${String(n).padStart(2, '0')}`;
    for (const [ext, contentType] of Object.entries(EXTENSIONES)) {
      const path = resolve(this.cfg.profileAssetsDir, CARPETA[kind], `${base}.${ext}`);
      if (existsSync(path)) {
        const st = statSync(path);
        if (st.isFile() && st.size > 0) return { path, contentType, version: Math.floor(st.mtimeMs / 1000) };
      }
    }
    return null;
  }

  list(kind: CatalogKind): CatalogItem[] {
    return Array.from({ length: this.slots(kind) }, (_, i) => {
      const n = i + 1;
      const f = this.file(kind, n);
      return {
        id: `${PREFIJO[kind]}-${String(n).padStart(2, '0')}`,
        kind,
        label: kind === 'AVATAR' ? `Foto ${n}` : `Banner ${n}`,
        available: f !== null,
        version: f?.version ?? null,
      };
    });
  }

  /** Archivo del id, o null si el id es inválido o el espacio sigue vacío. */
  resolveFile(id: string) {
    const p = this.parseId(id);
    return p ? this.file(p.kind, p.n) : null;
  }

  /** ¿Se puede elegir? (id válido, del tipo esperado y con imagen subida). */
  isSelectable(id: string, kind: CatalogKind): boolean {
    const p = this.parseId(id);
    return !!p && p.kind === kind && this.file(p.kind, p.n) !== null;
  }
}
