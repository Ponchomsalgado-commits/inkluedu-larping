import { Type } from 'class-transformer';
import {
  ArrayMaxSize, IsArray, IsBoolean, IsIn, IsInt, IsObject, IsOptional, IsString, IsUUID, Max, MaxLength, Min, MinLength, ValidateNested,
} from 'class-validator';

export class ListActivitiesQuery {
  /** `true` lista las archivadas (papelera); por defecto `false`. */
  @IsOptional() @IsIn(['true', 'false']) archived?: 'true' | 'false';
}

export class SettingsDto {
  @IsOptional() @IsInt() @Min(12) @Max(48) letra?: number;
  @IsOptional() @IsBoolean() espaciado?: boolean;
}

export class CreateActivityDto {
  @IsOptional() @IsUUID() templateId?: string;
  @IsString() @MinLength(1) @MaxLength(150) title: string;
  @IsOptional() @IsObject() contentJson?: Record<string, any>;
  @IsArray() @ArrayMaxSize(50) @IsString({ each: true }) mediaKeys: string[];
  @IsOptional() @IsString() @MaxLength(5000) instructions?: string;
  @IsOptional() @ValidateNested() @Type(() => SettingsDto) settings?: SettingsDto;
}

export class UpdateActivityDto {
  @IsOptional() @IsUUID() templateId?: string;
  @IsOptional() @IsString() @MinLength(1) @MaxLength(150) title?: string;
  @IsOptional() @IsObject() contentJson?: Record<string, any>;
  @IsOptional() @IsArray() @ArrayMaxSize(50) @IsString({ each: true }) mediaKeys?: string[];
  @IsOptional() @IsString() @MaxLength(5000) instructions?: string;
  @IsOptional() @ValidateNested() @Type(() => SettingsDto) settings?: SettingsDto;
}

export class ActivityTemplateRefDto {
  type: string;
  skin: string;
  displayName: string;
}

export class ActivitySummaryDto {
  id: string;
  title: string;
  template: ActivityTemplateRefDto | null;
  mediaCount: number;
  updatedAt: string;
  /** Nº de preguntas/ítems en contentJson (0 si solo hay material). */
  questionCount: number;
  /** Nº de asignaciones publicadas con esta actividad. */
  assignedCount: number;
  /** URL firmada de la primera imagen del material, o null. */
  thumbnailUrl: string | null;
  archivedAt: string | null;
}

export class MediaRefDto {
  key: string;
  name: string;
  contentType: string;
  url: string;
}

export class ActivitySettingsDto {
  letra: number;
  espaciado: boolean;
}

export class ActivityDetailDto {
  id: string;
  title: string;
  templateId: string | null;
  contentJson: Record<string, any> | null;
  mediaKeys: string[];
  media: MediaRefDto[];
  instructions: string | null;
  settings: ActivitySettingsDto;
  archivedAt: string | null;
}
