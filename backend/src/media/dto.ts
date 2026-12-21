import { IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';
import { MAX_UPLOAD_BYTES } from '../config';

export class MediaItemDto {
  key: string;
  name: string;
  contentType: string;
  sizeBytes: number;
  createdAt: string;
  url: string;
}

export class UploadResponseDto {
  key: string;
  name: string;
  contentType: string;
  sizeBytes: number;
  url: string;
}

export class UploadUrlDto {
  @IsString() @MinLength(1) @MaxLength(200) name: string;
  @IsInt() @Min(1) @Max(MAX_UPLOAD_BYTES) sizeBytes: number;
}

export class UploadUrlResponseDto {
  key: string;
  method: string;
  uploadUrl: string;
  headers: Record<string, string>;
  expiresIn: number;
}

export class CreateLinkDto {
  /** URL http/https del enlace (máx. 2000 caracteres). */
  @IsString() @MinLength(1) @MaxLength(2000) url: string;
  /** Nombre a mostrar (por defecto, el hostname). */
  @IsOptional() @IsString() @MaxLength(200) name?: string;
}

export class RenameMediaDto {
  @IsString() @MinLength(1) @MaxLength(200) name: string;
}

export class ConfirmDto {
  @IsOptional() @IsString() @MaxLength(200) name?: string;
}
