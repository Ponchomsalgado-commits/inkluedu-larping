import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import { AuthUser, CurrentUser, Roles } from '../common/decorators';
import { ClassroomsService } from './classrooms.service';
import {
  ClassroomCreatedDto, ClassroomMineDto, CreateClassroomDto, JoinCodeDto, JoinDto, JoinResponseDto, MemberDto, ProgressDto,
} from './dto/classroom.dto';

@ApiTags('classrooms')
@ApiBearerAuth()
@Controller('classrooms')
export class ClassroomsController {
  constructor(private readonly classrooms: ClassroomsService) {}

  @Roles('PROFESOR')
  @Post()
  @ApiCreatedResponse({ type: ClassroomCreatedDto })
  create(@CurrentUser() u: AuthUser, @Body() dto: CreateClassroomDto) {
    return this.classrooms.create(u.id, dto);
  }

  @Roles('PROFESOR', 'ESTUDIANTE')
  @Get('mine')
  @ApiOkResponse({ type: [ClassroomMineDto] })
  mine(@CurrentUser() u: AuthUser) {
    return this.classrooms.mine(u);
  }

  @Roles('ESTUDIANTE')
  @UseGuards(ThrottlerGuard)
  @Post('join')
  @HttpCode(200)
  @ApiOkResponse({ type: JoinResponseDto })
  join(@CurrentUser() u: AuthUser, @Body() dto: JoinDto) {
    return this.classrooms.join(u.id, dto.joinCode);
  }

  @Roles('PROFESOR')
  @Get(':id/members')
  @ApiOkResponse({ type: [MemberDto] })
  members(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.classrooms.members(u.id, id);
  }

  @Roles('PROFESOR')
  @Post(':id/regenerate-code')
  @HttpCode(200)
  @ApiOkResponse({ type: JoinCodeDto })
  regenerate(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.classrooms.regenerateCode(u.id, id);
  }

  @Roles('PROFESOR')
  @Delete(':id/members/:studentId')
  @HttpCode(204)
  async removeMember(
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('studentId', ParseUUIDPipe) studentId: string,
  ) {
    await this.classrooms.removeMember(u.id, id, studentId);
  }

  @Roles('PROFESOR')
  @Get(':id/progress')
  @ApiOkResponse({ type: ProgressDto })
  progress(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.classrooms.progress(u.id, id);
  }
}
