import { IsEmail, IsIn, IsString, MaxLength, MinLength } from 'class-validator';
import { PASSWORD_MIN_LENGTH } from '../../config';

export const ROLES_PUBLICOS = ['PROFESOR', 'ESTUDIANTE'] as const;

export class RegistroDto {
  @IsEmail() @MaxLength(254) email: string;
  @IsString() @MinLength(PASSWORD_MIN_LENGTH) @MaxLength(72) password: string;
  @IsString() @MinLength(1) @MaxLength(120) name: string;
  /** Lista blanca: solo PROFESOR o ESTUDIANTE. */
  @IsIn(ROLES_PUBLICOS as unknown as string[]) role: 'PROFESOR' | 'ESTUDIANTE';
}

export class LoginDto {
  @IsEmail() email: string;
  @IsString() @MinLength(1) @MaxLength(72) password: string;
}

export class RefreshDto {
  @IsString() @MinLength(10) @MaxLength(200) refreshToken: string;
}

export class UserDto {
  id: string;
  email: string;
  name: string;
  role: string;
  /** Id de la foto elegida del catálogo (`avatar-01`…), o null. */
  avatarId: string | null;
  /** Id del banner elegido del catálogo (`banner-01`…), o null. */
  bannerId: string | null;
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
