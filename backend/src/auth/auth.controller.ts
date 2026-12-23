import { Body, Controller, HttpCode, Post, Put, SetMetadata, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { AuthUser, CurrentUser, IS_PUBLIC, Public } from '../common/decorators';
import { AuthService } from './auth.service';
import {
  AuthResponseDto,
  ChangePasswordDto,
  ForgotPasswordDto,
  LoginDto,
  RecoveryEmailStatusDto,
  RefreshDto,
  RegistroDto,
  ResetPasswordDto,
  SetRecoveryEmailDto,
  TokensDto,
  VerifyRecoveryEmailDto,
} from './dto/auth.dto';

/** Límite más estricto que el general (la mitad de THROTTLE_LIMIT, mínimo 1) para las rutas de correo y códigos. */
const estricto = () => Math.max(1, Math.floor((Number(process.env.THROTTLE_LIMIT) || 10) / 2));
const STRICT = { default: { limit: estricto } };

@ApiTags('auth')
@Public()
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @UseGuards(ThrottlerGuard)
  @Post('registro')
  @ApiCreatedResponse({ type: AuthResponseDto })
  registro(@Body() dto: RegistroDto) {
    return this.auth.registro(dto);
  }

  @UseGuards(ThrottlerGuard)
  @Post('login')
  @HttpCode(200)
  @ApiOkResponse({ type: AuthResponseDto })
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto);
  }

  @Post('refrescar')
  @HttpCode(200)
  @ApiOkResponse({ type: TokensDto })
  refrescar(@Body() dto: RefreshDto) {
    return this.auth.refrescar(dto.refreshToken);
  }

  /** Única ruta de /auth que exige sesión (anula el @Public() de la clase). */
  @ApiBearerAuth()
  @SetMetadata(IS_PUBLIC, false)
  @UseGuards(ThrottlerGuard)
  @Post('password')
  @HttpCode(200)
  @ApiOkResponse({ type: TokensDto })
  password(@CurrentUser() u: AuthUser, @Body() dto: ChangePasswordDto) {
    return this.auth.changePassword(u.id, dto);
  }

  /** Guarda/cambia el correo de recuperación y envía el código de verificación (reenvía si se repite). */
  @ApiBearerAuth()
  @SetMetadata(IS_PUBLIC, false)
  @UseGuards(ThrottlerGuard)
  @Throttle(STRICT)
  @Put('recovery-email')
  @HttpCode(200)
  @ApiOkResponse({ type: RecoveryEmailStatusDto })
  setRecoveryEmail(@CurrentUser() u: AuthUser, @Body() dto: SetRecoveryEmailDto) {
    return this.auth.setRecoveryEmail(u.id, dto.email, dto.currentPassword);
  }

  /** Confirma el correo de recuperación con el código de 6 dígitos. */
  @ApiBearerAuth()
  @SetMetadata(IS_PUBLIC, false)
  @UseGuards(ThrottlerGuard)
  @Throttle(STRICT)
  @Post('recovery-email/verify')
  @HttpCode(200)
  @ApiOkResponse({ type: RecoveryEmailStatusDto })
  verifyRecoveryEmail(@CurrentUser() u: AuthUser, @Body() dto: VerifyRecoveryEmailDto) {
    return this.auth.verifyRecoveryEmail(u.id, dto.code);
  }

  /** Pública. SIEMPRE 204: no revela si la cuenta o el correo de recuperación existen. */
  @UseGuards(ThrottlerGuard)
  @Throttle(STRICT)
  @Post('forgot')
  @HttpCode(204)
  forgot(@Body() dto: ForgotPasswordDto) {
    this.auth.forgot(dto);
  }

  /** Pública. Cambia la contraseña con el código recibido y cierra TODAS las sesiones. */
  @UseGuards(ThrottlerGuard)
  @Throttle(STRICT)
  @Post('reset')
  @HttpCode(204)
  async reset(@Body() dto: ResetPasswordDto) {
    await this.auth.reset(dto);
  }

  /** Autenticado por posesión del refresh token (el access puede haber expirado). */
  @Post('logout')
  @HttpCode(204)
  async logout(@Body() dto: RefreshDto) {
    await this.auth.logout(dto.refreshToken);
  }
}
