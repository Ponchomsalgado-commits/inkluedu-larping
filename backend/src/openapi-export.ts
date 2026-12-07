import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { AppModule } from './app.module';
import { buildOpenApi } from './openapi';
import { configureApp } from './setup';

/** Genera backend/openapi.json sin conectarse a la base de datos. */
async function main() {
  process.env.STORAGE_DRIVER ??= 'local';
  process.env.DATABASE_URL ??= 'postgresql://x:x@localhost:5432/x';
  process.env.CATALOG_AUTOSEED = 'false';
  const app = await NestFactory.create(AppModule, { logger: false });
  configureApp(app);
  const doc = buildOpenApi(app);
  const out = join(process.cwd(), 'openapi.json');
  writeFileSync(out, JSON.stringify(doc, null, 2) + '\n');
  console.log(`openapi.json escrito en ${out} (${Object.keys(doc.paths).length} rutas)`);
  await app.close();
}
main();
