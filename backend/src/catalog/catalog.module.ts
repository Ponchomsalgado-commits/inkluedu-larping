import { Injectable, Logger, Module, OnApplicationBootstrap } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { seedCatalog } from './catalog';

/** Garantiza al arrancar que plantillas y badges existan (idempotente). */
@Injectable()
export class CatalogBootstrap implements OnApplicationBootstrap {
  private readonly logger = new Logger('Catalog');
  constructor(private readonly prisma: PrismaService) {}

  async onApplicationBootstrap() {
    if (process.env.CATALOG_AUTOSEED === 'false') return;
    try {
      await seedCatalog(this.prisma);
    } catch (e) {
      this.logger.error(`No se pudo sembrar el catálogo: ${(e as Error).message}`);
    }
  }
}

@Module({ providers: [CatalogBootstrap] })
export class CatalogModule {}
