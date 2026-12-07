import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Matches, ValidateIf } from 'class-validator';

const ID = /^(avatar|banner)-\d{2}$/;

/** Solo ids del catálogo. `null` quita la elección. Un campo omitido no se toca. */
export class UpdateProfileDto {
  @ApiPropertyOptional({ nullable: true, example: 'avatar-03' })
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @Matches(ID, { message: 'avatarId inválido' })
  avatarId?: string | null;

  @ApiPropertyOptional({ nullable: true, example: 'banner-02' })
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @Matches(ID, { message: 'bannerId inválido' })
  bannerId?: string | null;
}

export class CatalogItemDto {
  id: string;
  kind: string;
  label: string;
  available: boolean;
  version: number | null;
}

export class CatalogDto {
  avatars: CatalogItemDto[];
  banners: CatalogItemDto[];
}
