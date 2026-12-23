import { PrismaClient } from '@prisma/client';
import { SCHEMA_PREGUNTAS, SEED_TEMPLATES } from '../templates/seed-schemas';
import { SEED_BADGES } from './badge-catalog';

/** Upsert idempotente del catálogo fijo (plantillas y badges). */
export async function seedCatalog(prisma: PrismaClient) {
  for (const t of SEED_TEMPLATES) {
    await prisma.gameTemplate.upsert({
      where: { type_skin: { type: t.type, skin: t.skin } },
      update: { displayName: t.displayName, schemaJson: SCHEMA_PREGUNTAS as any, minAppVersion: t.minAppVersion },
      create: { ...t, schemaJson: SCHEMA_PREGUNTAS as any },
    });
  }
  for (const b of SEED_BADGES) {
    await prisma.badge.upsert({ where: { code: b.code }, update: { name: b.name, description: b.description, criteria: b.criteria, thresholds: b.thresholds }, create: b });
  }
}
