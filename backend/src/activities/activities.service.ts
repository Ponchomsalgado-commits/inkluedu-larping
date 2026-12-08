import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { badRequest, conflict, notFound } from '../common/app-exception';
import { MediaService } from '../media/media.service';
import { PrismaService } from '../prisma/prisma.service';
import { TemplatesService } from '../templates/templates.service';
import { CreateActivityDto, UpdateActivityDto } from './dto/activity.dto';

const DEFAULT_SETTINGS = { letra: 20, espaciado: false };

@Injectable()
export class ActivitiesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly templates: TemplatesService,
    private readonly media: MediaService,
  ) {}

  /**
   * Biblioteca del profesor. Sin N+1 y sin cargar `contentJson`: 1 consulta de filas (select mínimo),
   * 1 de conteo de preguntas en SQL, 1 groupBy de asignaciones y 1 de media para las miniaturas.
   */
  async list(teacherId: string, archived = false) {
    const rows = await this.prisma.teacherActivity.findMany({
      where: { teacherId, archivedAt: archived ? { not: null } : null },
      select: {
        id: true,
        title: true,
        mediaKeys: true,
        updatedAt: true,
        archivedAt: true,
        template: { select: { type: true, skin: true, displayName: true } },
      },
      orderBy: { updatedAt: 'desc' },
    });
    if (rows.length === 0) return [];
    const ids = rows.map((r) => r.id);
    const [counts, assigned, thumbs] = await Promise.all([
      this.prisma.$queryRaw<{ id: string; n: number }[]>(Prisma.sql`
        SELECT id::text AS id,
               CASE WHEN jsonb_typeof(content_json->'preguntas') = 'array'
                    THEN jsonb_array_length(content_json->'preguntas') ELSE 0 END AS n
        FROM teacher_activities
        WHERE teacher_id = ${teacherId}::uuid AND id = ANY(${ids}::uuid[])`),
      this.prisma.assignment.groupBy({ by: ['activityId'], where: { activityId: { in: ids } }, _count: { _all: true } }),
      this.media.firstImageUrls(rows.map((r) => r.mediaKeys)),
    ]);
    const questionCount = new Map(counts.map((c) => [c.id, Number(c.n)]));
    const assignedCount = new Map(assigned.map((g) => [g.activityId, g._count._all]));
    return rows.map((a, i) => ({
      id: a.id,
      title: a.title,
      template: a.template ? { type: a.template.type, skin: a.template.skin, displayName: a.template.displayName } : null,
      mediaCount: a.mediaKeys.length,
      updatedAt: a.updatedAt.toISOString(),
      questionCount: questionCount.get(a.id) ?? 0,
      assignedCount: assignedCount.get(a.id) ?? 0,
      thumbnailUrl: thumbs[i],
      archivedAt: a.archivedAt ? a.archivedAt.toISOString() : null,
    }));
  }

  async get(teacherId: string, id: string) {
    return this.detail(await this.findOwned(teacherId, id));
  }

  async create(teacherId: string, dto: CreateActivityDto) {
    const mediaKeys = [...new Set(dto.mediaKeys ?? [])];
    await this.checkState(teacherId, dto.templateId ?? null, dto.contentJson ?? null, mediaKeys);
    const row = await this.prisma.teacherActivity.create({
      data: {
        teacherId,
        templateId: dto.templateId ?? null,
        title: dto.title.trim(),
        contentJson: dto.contentJson ?? undefined,
        mediaKeys,
        instructions: dto.instructions ?? null,
        settingsJson: { ...DEFAULT_SETTINGS, ...stripUndefined(dto.settings) },
      },
    });
    return this.detail(row);
  }

  async update(teacherId: string, id: string, dto: UpdateActivityDto) {
    const cur = await this.findOwned(teacherId, id);
    if (cur.archivedAt) throw conflict('La actividad está archivada', 'ACTIVITY_ARCHIVED');
    const templateId = dto.templateId !== undefined ? dto.templateId : cur.templateId;
    const contentJson = dto.contentJson !== undefined ? dto.contentJson : (cur.contentJson as any);
    const mediaKeys = dto.mediaKeys !== undefined ? [...new Set(dto.mediaKeys)] : cur.mediaKeys;
    // Se revalida solo lo que cambió (el material anterior ya estaba validado).
    await this.checkState(
      teacherId,
      templateId,
      contentJson,
      mediaKeys,
      dto.mediaKeys !== undefined ? mediaKeys.filter((k) => !cur.mediaKeys.includes(k)) : [],
    );
    const row = await this.prisma.teacherActivity.update({
      where: { id },
      data: {
        templateId,
        title: dto.title?.trim(),
        contentJson: contentJson ?? undefined,
        mediaKeys,
        instructions: dto.instructions,
        settingsJson: dto.settings ? { ...(cur.settingsJson as object), ...stripUndefined(dto.settings) } : undefined,
      },
    });
    return this.detail(row);
  }

  async archive(teacherId: string, id: string) {
    await this.findOwned(teacherId, id);
    await this.prisma.teacherActivity.update({ where: { id }, data: { archivedAt: new Date() } });
  }

  /** Deshace el archivado (idempotente). */
  async unarchive(teacherId: string, id: string) {
    await this.findOwned(teacherId, id);
    await this.prisma.teacherActivity.updateMany({ where: { id, teacherId }, data: { archivedAt: null, updatedAt: new Date() } });
  }

  /** Copia independiente («Copia de …») con el mismo contenido y material; ya validado en el original. */
  async duplicate(teacherId: string, id: string) {
    const a = await this.findOwned(teacherId, id);
    const row = await this.prisma.teacherActivity.create({
      data: {
        teacherId,
        templateId: a.templateId,
        title: `Copia de ${a.title}`.slice(0, 150),
        contentJson: (a.contentJson as Prisma.InputJsonValue | null) ?? undefined,
        mediaKeys: a.mediaKeys,
        instructions: a.instructions,
        settingsJson: (a.settingsJson as Prisma.InputJsonValue) ?? DEFAULT_SETTINGS,
      },
    });
    return this.detail(row);
  }

  /** Dueño o 404 (no se revela la existencia de actividades ajenas). */
  async findOwned(teacherId: string, id: string) {
    const a = await this.prisma.teacherActivity.findFirst({ where: { id, teacherId } });
    if (!a) throw notFound('La actividad no existe');
    return a;
  }

  private async checkState(
    teacherId: string,
    templateId: string | null,
    contentJson: unknown,
    mediaKeys: string[],
    newKeys: string[] = mediaKeys,
  ) {
    if (contentJson != null && !templateId) {
      throw badRequest('contentJson requiere una plantilla', [{ field: '/templateId', message: 'Requerido cuando hay contentJson' }]);
    }
    if (templateId) {
      const tpl = await this.templates.getOrFail(templateId);
      if (contentJson == null) {
        throw badRequest('Una actividad con plantilla necesita contentJson', [{ field: '/contentJson', message: 'Requerido' }]);
      }
      this.templates.validar(tpl, contentJson);
    } else if (mediaKeys.length === 0) {
      throw badRequest('La actividad necesita una plantilla con contenido o al menos un material', [
        { field: '/mediaKeys', message: 'Agrega material o elige una plantilla' },
      ]);
    }
    await this.media.assertOwned(teacherId, newKeys);
  }

  private async detail(a: Awaited<ReturnType<ActivitiesService['findOwned']>>) {
    const media = await this.media.describeKeys(a.mediaKeys);
    return {
      id: a.id,
      title: a.title,
      templateId: a.templateId,
      contentJson: (a.contentJson as Record<string, unknown> | null) ?? null,
      mediaKeys: a.mediaKeys,
      media,
      instructions: a.instructions,
      settings: { ...DEFAULT_SETTINGS, ...(a.settingsJson as object) } as { letra: number; espaciado: boolean },
      archivedAt: a.archivedAt ? a.archivedAt.toISOString() : null,
    };
  }
}

function stripUndefined<T extends object | undefined>(o: T): Partial<NonNullable<T>> {
  return Object.fromEntries(Object.entries(o ?? {}).filter(([, v]) => v !== undefined)) as any;
}
