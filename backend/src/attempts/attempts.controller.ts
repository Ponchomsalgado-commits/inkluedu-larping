import { Body, Controller, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiCreatedResponse, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser, Roles } from '../common/decorators';
import { AttemptsService } from './attempts.service';
import { EnviarIntentoDto, ResultadoIntentoDto } from './dto/attempt.dto';

@ApiTags('attempts')
@ApiBearerAuth()
@Roles('ESTUDIANTE')
@Controller('attempts')
export class AttemptsController {
  constructor(private readonly attempts: AttemptsService) {}

  /** 201 siempre que se acepta (también en reenvíos idempotentes). */
  @Post()
  @ApiCreatedResponse({ type: ResultadoIntentoDto })
  enviar(@CurrentUser() u: AuthUser, @Body() dto: EnviarIntentoDto) {
    return this.attempts.enviar(dto, u.id);
  }
}
