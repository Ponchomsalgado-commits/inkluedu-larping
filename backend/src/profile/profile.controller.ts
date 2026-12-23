import { Body, Controller, Get, Header, HttpCode, Param, Put, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { Response } from 'express';
import { UserDto } from '../auth/dto/auth.dto';
import { badRequest, notFound } from '../common/app-exception';
import { AuthUser, CurrentUser, Public, Roles } from '../common/decorators';
import { BADGES_EVALUATE } from '../badges/events';
import { BadgesService } from '../badges/badges.service';
import { UsersService } from '../users/users.service';
import { CatalogDto, UpdateProfileDto } from './dto/profile.dto';
import { ProfileCatalogService } from './profile-catalog.service';

@ApiTags('profile')
@Controller('profile')
export class ProfileController {
  constructor(
    private readonly catalog: ProfileCatalogService,
    private readonly users: UsersService,
    private readonly badges: BadgesService,
    private readonly events: EventEmitter2,
  ) {}

  @ApiBearerAuth()
  @Get('catalog')
  @ApiOkResponse({ type: CatalogDto })
  getCatalog(): CatalogDto {
    return { avatars: this.catalog.list('AVATAR'), banners: this.catalog.list('BANNER') };
  }

  @ApiBearerAuth()
  @Get('me')
  @ApiOkResponse({ type: UserDto })
  async me(@CurrentUser() u: AuthUser) {
    const user = await this.users.findById(u.id);
    if (!user) throw notFound('El usuario no existe');
    return this.users.toPublic(user);
  }

  /** Elegir foto/banner del catálogo. Solo alumnos; no admite subir archivos. */
  @ApiBearerAuth()
  @Roles('ESTUDIANTE')
  @Put('me')
  @HttpCode(200)
  @ApiOkResponse({ type: UserDto })
  async update(@CurrentUser() u: AuthUser, @Body() dto: UpdateProfileDto) {
    const data: { avatarId?: string | null; bannerId?: string | null; showcase?: string[] } = {};
    if (dto.avatarId !== undefined) {
      if (dto.avatarId !== null && !this.catalog.isSelectable(dto.avatarId, 'AVATAR')) {
        throw badRequest('Esa foto no está disponible', [{ field: '/avatarId', message: 'No disponible' }], 'PROFILE_ITEM_UNAVAILABLE');
      }
      data.avatarId = dto.avatarId;
    }
    if (dto.bannerId !== undefined) {
      if (dto.bannerId !== null && !this.catalog.isSelectable(dto.bannerId, 'BANNER')) {
        throw badRequest('Ese banner no está disponible', [{ field: '/bannerId', message: 'No disponible' }], 'PROFILE_ITEM_UNAVAILABLE');
      }
      data.bannerId = dto.bannerId;
    }
    if (dto.showcase !== undefined) {
      const bad = () =>
        badRequest('Solo puedes presumir hasta 3 insignias que ya ganaste', [{ field: '/showcase', message: 'No disponible' }], 'PROFILE_ITEM_UNAVAILABLE');
      if (dto.showcase.length > 3 || new Set(dto.showcase).size !== dto.showcase.length) throw bad();
      if (dto.showcase.length > 0) {
        const earned = await this.badges.earnedCodes(u.id);
        if (dto.showcase.some((c) => !earned.has(c))) throw bad();
      }
      data.showcase = dto.showcase;
    }
    const user = await this.users.updateProfile(u.id, data);
    this.events.emit(BADGES_EVALUATE, { studentId: u.id });
    return this.users.toPublic(user);
  }

  /**
   * Imagen del catálogo. Pública: es arte de la app, sin datos personales, y así
   * `Image.network`/`<img>` la cargan sin cabeceras. El id pasa por una expresión regular y el
   * archivo se busca por nombre fijo: no hay forma de salir de la carpeta.
   */
  @Public()
  @Get('assets/:id')
  @Header('Cache-Control', 'public, max-age=300')
  @Header('X-Content-Type-Options', 'nosniff')
  @Header('Cross-Origin-Resource-Policy', 'cross-origin')
  asset(@Param('id') id: string, @Res() res: Response) {
    const f = this.catalog.resolveFile(id);
    if (!f) throw notFound('La imagen no existe');
    res.type(f.contentType);
    res.sendFile(f.path);
  }
}
