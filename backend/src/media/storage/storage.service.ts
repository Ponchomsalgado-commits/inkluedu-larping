/** Interfaz de almacenamiento: S3 (SeaweedFS/S3/R2) o disco local (dev/tests). */
export interface StorageService {
  readonly driver: 's3' | 'local';
  putFile(key: string, filePath: string, contentType: string): Promise<void>;
  /** URL firmada de lectura con caducidad corta. */
  getSignedUrl(key: string, ttlSec: number): Promise<string>;
  /** URL prefirmada de subida (PUT directo al almacenamiento). */
  createUploadUrl(key: string, contentType: string, ttlSec: number): Promise<{ url: string; headers: Record<string, string> }>;
  head(key: string): Promise<{ size: number } | null>;
  readHead(key: string, bytes: number): Promise<Buffer>;
  delete(key: string): Promise<void>;
  ping(): Promise<boolean>;
}

export const STORAGE = 'STORAGE_SERVICE';
