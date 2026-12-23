import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser, Roles } from '../common/decorators';
import { AssignmentsService } from './assignments.service';
import {
  AssignmentCreatedDto, AssignmentDetailDto, AssignmentMeDto, AssignmentTeacherDto, BulkAssignmentDto, BulkAssignmentItemDto, CreateAssignmentDto,
  MaterialViewedDto, PlayDto, PracticeDto, UpdateAssignmentDto,
} from './dto/assignment.dto';

@ApiTags('assignments')
@ApiBearerAuth()
@Controller('assignments')
export class AssignmentsController {
  constructor(private readonly assignments: AssignmentsService) {}

  @Roles('PROFESOR')
  @Post()
  @ApiCreatedResponse({ type: AssignmentCreatedDto })
  create(@CurrentUser() u: AuthUser, @Body() dto: CreateAssignmentDto) {
    return this.assignments.create(u.id, dto);
  }

  @Roles('PROFESOR')
  @Post('bulk')
  @ApiCreatedResponse({ type: [BulkAssignmentItemDto] })
  bulk(@CurrentUser() u: AuthUser, @Body() dto: BulkAssignmentDto) {
    return this.assignments.bulk(u.id, dto);
  }

  @Roles('PROFESOR')
  @Get()
  @ApiOkResponse({ type: [AssignmentTeacherDto] })
  list(@CurrentUser() u: AuthUser) {
    return this.assignments.listForTeacher(u.id);
  }

  @Roles('ESTUDIANTE')
  @Get('me')
  @ApiOkResponse({ type: [AssignmentMeDto] })
  me(@CurrentUser() u: AuthUser) {
    return this.assignments.me(u.id);
  }

  /** Detalle para editar lo ya publicado (solo el profesor del salón). */
  @Roles('PROFESOR')
  @Get(':id')
  @ApiOkResponse({ type: AssignmentDetailDto })
  detail(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.assignments.getForTeacher(id, u.id);
  }

  /** Edita fecha/hora de entrega, entregas tardías, material e instrucciones; avisa a los alumnos. */
  @Roles('PROFESOR')
  @Patch(':id')
  @ApiOkResponse({ type: AssignmentDetailDto })
  update(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateAssignmentDto) {
    return this.assignments.update(id, u.id, dto);
  }

  @Roles('ESTUDIANTE')
  @Get(':id/play')
  @ApiOkResponse({ type: PlayDto })
  play(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.assignments.play(id, u.id);
  }

  @Roles('ESTUDIANTE')
  @Post(':id/material-viewed')
  @HttpCode(204)
  async materialViewed(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: MaterialViewedDto) {
    await this.assignments.materialViewed(id, u.id, dto.key);
  }

  /** Mejor resultado en modo práctica (para la insignia «Superándote»). Solo tras entregar la actividad real. */
  @Roles('ESTUDIANTE')
  @Post(':id/practice')
  @HttpCode(204)
  async practice(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: PracticeDto) {
    await this.assignments.savePractice(id, u.id, dto.respuestas);
  }
}
