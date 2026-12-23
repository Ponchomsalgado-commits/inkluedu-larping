import { Transform } from 'class-transformer';
import { IsEmail, IsIn, IsString, Matches, MaxLength, MinLength, ValidateIf } from 'class-validator';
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

/** Quita espacios y pasa a minúsculas antes de validar. */
const normalizarCorreo = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().toLowerCase() : value);

export class SetRecoveryEmailDto {
  /** Correo de recuperación: distinto del correo de acceso. */
  @Transform(normalizarCorreo) @IsEmail() @MaxLength(254) email: string;
  /** Contraseña actual: sin ella, una sesión robada podría apropiarse de la cuenta. */
  @IsString() @MinLength(1) @MaxLength(72) currentPassword: string;
}

export class VerifyRecoveryEmailDto {
  /** Código de 6 dígitos que llegó al correo de recuperación. */
  @IsString() @Matches(/^\d{6}$/, { message: 'El código son 6 dígitos' }) code: string;
}

export class ForgotPasswordDto {
  /** Correo con el que la persona entra a la app (el código se envía a su correo de recuperación). */
  @Transform(normalizarCorreo) @IsEmail() @MaxLength(254) email: string;
}

export class ResetPasswordDto {
  @Transform(normalizarCorreo) @IsEmail() @MaxLength(254) email: string;
  @IsString() @Matches(/^\d{6}$/, { message: 'El código son 6 dígitos' }) code: string;
  @IsString() @MinLength(PASSWORD_MIN_LENGTH) @MaxLength(72) newPassword: string;
}

/** Estado del correo de recuperación (siempre enmascarado). */
export class RecoveryEmailStatusDto {
  /** Correo enmascarado (`ma***@dominio.com`) o null si no hay. */
  recoveryEmail: string | null;
  recoveryEmailVerified: boolean;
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
  /** Tu correo de recuperación enmascarado (`ma***@dominio.com`), o null. Solo lo ves tú. */
  recoveryEmail: string | null;
  /** true si ya confirmaste el correo de recuperación con el código. */
  recoveryEmailVerified: boolean;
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
