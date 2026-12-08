import { Body, Controller, HttpCode, Post, SetMetadata, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import { AuthUser, CurrentUser, IS_PUBLIC, Public } from '../common/decorators';
import { AuthService } from './auth.service';
import { AuthResponseDto, ChangePasswordDto, LoginDto, RefreshDto, RegistroDto, TokensDto } from './dto/auth.dto';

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

  /** Autenticado por posesión del refresh token (el access puede haber expirado). */
  @Post('logout')
  @HttpCode(204)
  async logout(@Body() dto: RefreshDto) {
    await this.auth.logout(dto.refreshToken);
  }
}
