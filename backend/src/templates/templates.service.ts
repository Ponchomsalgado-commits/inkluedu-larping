import { Injectable } from '@nestjs/common';
import { notFound } from '../common/app-exception';
import { PrismaService } from '../prisma/prisma.service';
import { validarContenido } from './content-validator';

@Injectable()
export class TemplatesService {
  constructor(private readonly prisma: PrismaService) {}

  async list() {
    const rows = await this.prisma.gameTemplate.findMany({ orderBy: [{ type: 'asc' }, { skin: 'asc' }] });
    return rows.map((t) => ({
      id: t.id,
      type: t.type,
      skin: t.skin,
      displayName: t.displayName,
      schemaJson: t.schemaJson as Record<string, unknown>,
      minAppVersion: t.minAppVersion,
    }));
  }

  async getOrFail(id: string) {
    const t = await this.prisma.gameTemplate.findUnique({ where: { id } });
    if (!t) throw notFound('La plantilla no existe');
    return t;
  }

  /** Siempre revalida en el backend (nunca se confía en el frontend). */
  validar(template: { id: string; schemaJson: unknown }, contenido: unknown) {
    validarContenido(template.schemaJson as object, contenido, template.id);
  }
}
