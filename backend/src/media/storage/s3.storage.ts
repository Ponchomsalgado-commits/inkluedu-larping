import {
  CreateBucketCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { createReadStream, statSync } from 'node:fs';
import { AppConfig } from '../../config';
import { StorageService } from './storage.service';

/** Cliente S3 compatible (SeaweedFS en dev; S3/R2 en producción). */
export class S3StorageService implements StorageService {
  readonly driver = 's3' as const;
  private readonly client: S3Client;
  private readonly signer: S3Client;
  private readonly bucket: string;
  private bucketReady?: Promise<void>;

  constructor(cfg: AppConfig) {
    this.bucket = cfg.s3.bucket;
    const base = {
      region: cfg.s3.region,
      forcePathStyle: cfg.s3.forcePathStyle,
      credentials:
        cfg.s3.accessKey && cfg.s3.secretKey
          ? { accessKeyId: cfg.s3.accessKey, secretAccessKey: cfg.s3.secretKey }
          : undefined,
      requestChecksumCalculation: 'WHEN_REQUIRED' as const,
      responseChecksumValidation: 'WHEN_REQUIRED' as const,
    };
    this.client = new S3Client({ ...base, endpoint: cfg.s3.endpoint });
    // Las URLs firmadas deben apuntar a un host alcanzable por el cliente (no el de la red interna de Docker).
    this.signer = new S3Client({ ...base, endpoint: cfg.s3.publicEndpoint ?? cfg.s3.endpoint });
  }

  /** Crea el bucket la primera vez que se necesita (idempotente). */
  private ensureBucket() {
    return (this.bucketReady ??= (async () => {
      try {
        await this.client.send(new HeadBucketCommand({ Bucket: this.bucket }));
      } catch {
        await this.client.send(new CreateBucketCommand({ Bucket: this.bucket }));
      }
    })().catch((e) => {
      this.bucketReady = undefined;
      throw e;
    }));
  }

  async putFile(key: string, filePath: string, contentType: string) {
    await this.ensureBucket();
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: createReadStream(filePath), // streaming: nunca se carga el archivo en memoria
        ContentType: contentType,
        ContentLength: statSync(filePath).size,
      }),
    );
  }

  async putBuffer(key: string, data: Buffer, contentType: string) {
    await this.ensureBucket();
    await this.client.send(new PutObjectCommand({ Bucket: this.bucket, Key: key, Body: data, ContentType: contentType, ContentLength: data.length }));
  }

  async readAll(key: string) {
    const r = await this.client.send(new GetObjectCommand({ Bucket: this.bucket, Key: key }));
    return Buffer.from(await r.Body!.transformToByteArray());
  }

  getSignedUrl(key: string, ttlSec: number) {
    return getSignedUrl(this.signer, new GetObjectCommand({ Bucket: this.bucket, Key: key }), { expiresIn: ttlSec });
  }

  async createUploadUrl(key: string, contentType: string, ttlSec: number) {
    await this.ensureBucket();
    const url = await getSignedUrl(this.signer, new PutObjectCommand({ Bucket: this.bucket, Key: key, ContentType: contentType }), {
      expiresIn: ttlSec,
      signableHeaders: new Set(['content-type']),
    });
    return { url, headers: { 'Content-Type': contentType } };
  }

  async head(key: string) {
    try {
      const r = await this.client.send(new HeadObjectCommand({ Bucket: this.bucket, Key: key }));
      return { size: Number(r.ContentLength ?? 0) };
    } catch {
      return null;
    }
  }

  async readHead(key: string, bytes: number) {
    const r = await this.client.send(new GetObjectCommand({ Bucket: this.bucket, Key: key, Range: `bytes=0-${bytes - 1}` }));
    return Buffer.from(await r.Body!.transformToByteArray());
  }

  async delete(key: string) {
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
  }

  async ping() {
    try {
      await this.ensureBucket();
      return true;
    } catch {
      return false;
    }
  }
}
