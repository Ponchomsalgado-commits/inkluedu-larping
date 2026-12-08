import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser, Roles } from '../common/decorators';
import { AssignmentsService } from './assignments.service';
import { AssignmentCreatedDto, AssignmentMeDto, AssignmentTeacherDto, BulkAssignmentDto, BulkAssignmentItemDto, CreateAssignmentDto, MaterialViewedDto, PlayDto } from './dto/assignment.dto';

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
}
