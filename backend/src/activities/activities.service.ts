import { Injectable } from '@nestjs/common';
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

  async list(teacherId: string) {
    const rows = await this.prisma.teacherActivity.findMany({
      where: { teacherId, archivedAt: null },
      include: { template: true },
      orderBy: { updatedAt: 'desc' },
    });
    return rows.map((a) => ({
      id: a.id,
      title: a.title,
      template: a.template ? { type: a.template.type, skin: a.template.skin, displayName: a.template.displayName } : null,
      mediaCount: a.mediaKeys.length,
      updatedAt: a.updatedAt.toISOString(),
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
