import {
  Body, Controller, Delete, Get, HttpCode, Param, Patch, Put, Query, Req, Res, UploadedFile, UseInterceptors, Post,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiCreatedResponse, ApiNoContentResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { diskStorage } from 'multer';
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { badRequest, notFound, AppException } from '../common/app-exception';
import { AuthUser, CurrentUser, Public, Roles } from '../common/decorators';
import { MAX_UPLOAD_BYTES } from '../config';
import { ConfirmDto, CreateLinkDto, MediaItemDto, RenameMediaDto, UploadResponseDto, UploadUrlDto, UploadUrlResponseDto } from './dto';
import { ALLOWED, CONTENT_TYPE_POR_EXT, extensionDe } from './file-type';
import { MediaService } from './media.service';
import { LocalStorageService } from './storage/local.storage';

const tmpDir = () => {
  const d = process.env.UPLOAD_TMP_DIR || join(tmpdir(), 'inkluedu-uploads');
  mkdirSync(d, { recursive: true });
  return d;
};

@ApiTags('media')
@Controller('media')
export class MediaController {
  constructor(private readonly media: MediaService) {}

  @ApiBearerAuth()
  @Roles('PROFESOR')
  @Get()
  @ApiOkResponse({ type: [MediaItemDto] })
  list(@CurrentUser() user: AuthUser) {
    return this.media.list(user.id);
  }

  /** Multer en DISCO (nunca memoryStorage): archivos de hasta 50 MB sin picos de RAM. */
  @ApiBearerAuth()
  @Roles('PROFESOR')
  @Post('upload')
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' } } } })
  @ApiCreatedResponse({ type: UploadResponseDto })
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({ destination: (_r, _f, cb) => cb(null, tmpDir()), filename: (_r, _f, cb) => cb(null, randomUUID()) }),
      limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
    }),
  )
  upload(@CurrentUser() user: AuthUser, @UploadedFile() file: Express.Multer.File) {
    return this.media.registerUpload(user.id, file);
  }

  /** Enlace externo (http/https): se guarda como objeto .url (text/uri-list) con la URL en texto. */
  @ApiBearerAuth()
  @Roles('PROFESOR')
  @Post('link')
  @ApiCreatedResponse({ type: UploadResponseDto })
  link(@CurrentUser() user: AuthUser, @Body() dto: CreateLinkDto) {
    return this.media.createLink(user.id, dto.url, dto.name);
  }

  @ApiBearerAuth()
  @Roles('PROFESOR')
  @Post('upload-url')
  @ApiCreatedResponse({ type: UploadUrlResponseDto })
  uploadUrl(@CurrentUser() user: AuthUser, @Body() dto: UploadUrlDto) {
    return this.media.createUploadUrl(user.id, dto.name, dto.sizeBytes);
  }

  @ApiBearerAuth()
  @Roles('PROFESOR')
  @Post(':key/confirm')
  @ApiCreatedResponse({ type: MediaItemDto })
  confirm(@CurrentUser() user: AuthUser, @Param('key') key: string, @Body() dto: ConfirmDto) {
    return this.media.confirm(user.id, key, dto.name);
  }

  /** Renombra el archivo; el nombre nuevo se ve en todas las actividades que lo usan. */
  @ApiBearerAuth()
  @Roles('PROFESOR')
  @Patch(':key')
  @ApiOkResponse({ type: MediaItemDto })
  rename(@CurrentUser() user: AuthUser, @Param('key') key: string, @Body() dto: RenameMediaDto) {
    return this.media.rename(user.id, key, dto.name);
  }

  /** Quita el archivo de «Mi material»; las actividades que ya lo usan lo conservan. */
  @ApiBearerAuth()
  @Roles('PROFESOR')
  @Delete(':key')
  @HttpCode(204)
  @ApiNoContentResponse()
  async remove(@CurrentUser() user: AuthUser, @Param('key') key: string) {
    await this.media.remove(user.id, key);
  }

  // ---- Driver local: URLs firmadas (la firma HMAC reemplaza al JWT) ----

  @Public()
  @Get('file')
  async file(@Query('key') key: string, @Query('exp') exp: string, @Query('sig') sig: string, @Res() res: Response) {
    const local = this.local();
    if (!local.verify('GET', key, Number(exp), sig)) throw new AppException(403, 'SIGNATURE_INVALID', 'Prohibido', 'URL firmada inválida o expirada');
    const h = await local.head(key);
    if (!h) throw notFound('Archivo no encontrado');
    const ct = CONTENT_TYPE_POR_EXT[extensionDe(key)] ?? ALLOWED[extensionDe(key)]?.contentType ?? 'application/octet-stream';
    res.setHeader('Content-Type', ct);
    res.setHeader('Content-Length', String(h.size));
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, max-age=60');
    local.openRead(key).pipe(res);
  }

  @Public()
  @Put('file')
  @HttpCode(200)
  async putFile(@Query('key') key: string, @Query('exp') exp: string, @Query('sig') sig: string, @Req() req: Request) {
    const local = this.local();
    if (!local.verify('PUT', key, Number(exp), sig)) throw new AppException(403, 'SIGNATURE_INVALID', 'Prohibido', 'URL firmada inválida o expirada');
    try {
      await local.putStream(key, req, MAX_UPLOAD_BYTES);
    } catch (e: any) {
      if (e?.message === 'too_large') throw new AppException(413, 'PAYLOAD_TOO_LARGE', 'Archivo demasiado grande', 'Máximo 50 MB');
      throw e;
    }
    return { ok: true };
  }

  private local(): LocalStorageService {
    const s = this.media.storage;
    if (!(s instanceof LocalStorageService)) throw notFound();
    return s;
  }
}
