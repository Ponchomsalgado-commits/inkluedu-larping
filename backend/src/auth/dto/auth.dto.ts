import { Transform } from 'class-transformer';
import { IsEmail, IsIn, IsString, MaxLength, MinLength, ValidateIf } from 'class-validator';
import { PASSWORD_MIN_LENGTH } from '../../config';

export const ROLES_PUBLICOS = ['PROFESOR', 'ESTUDIANTE'] as const;

export class RegistroDto {
  @IsEmail() @MaxLength(254) email: string;
  @IsString() @MinLength(PASSWORD_MIN_LENGTH) @MaxLength(72) password: string;
  /** Nombre(s). */
  @IsString() @MinLength(1) @MaxLength(120) name: string;
  /** Apellidos: obligatorios para ESTUDIANTE, opcionales para PROFESOR. */
  @ValidateIf((o: RegistroDto) => o.role === 'ESTUDIANTE' || (o.lastName !== undefined && o.lastName !== null))
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString() @MinLength(1) @MaxLength(120)
  lastName?: string;
  /** Lista blanca: solo PROFESOR o ESTUDIANTE. */
  @IsIn(ROLES_PUBLICOS as unknown as string[]) role: 'PROFESOR' | 'ESTUDIANTE';
}

export class LoginDto {
  @IsEmail() email: string;
  @IsString() @MinLength(1) @MaxLength(72) password: string;
}

export class ChangePasswordDto {
  @IsString() @MinLength(1) @MaxLength(72) currentPassword: string;
  @IsString() @MinLength(PASSWORD_MIN_LENGTH) @MaxLength(72) newPassword: string;
}

export class RefreshDto {
  @IsString() @MinLength(10) @MaxLength(200) refreshToken: string;
}

export class UserDto {
  id: string;
  email: string;
  name: string;
  /** Apellidos, o null en usuarios antiguos. */
  lastName: string | null;
  role: string;
  /** Id de la foto elegida del catálogo (`avatar-01`…), o null. */
  avatarId: string | null;
  /** Id del banner elegido del catálogo (`banner-01`…), o null. */
  bannerId: string | null;
  /** Códigos de insignias ganadas elegidas para presumir (máx. 3). */
  showcase: string[];
}

export class AuthResponseDto {
  accessToken: string;
  refreshToken: string;
  user: UserDto;
}

export class TokensDto {
  accessToken: string;
  refreshToken: string;
}
