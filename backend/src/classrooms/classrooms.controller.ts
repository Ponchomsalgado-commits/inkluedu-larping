import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import { AuthUser, CurrentUser, Roles } from '../common/decorators';
import { ClassroomsService } from './classrooms.service';
import {
  ClassmateProfileDto, ClassroomCreatedDto, ClassroomMineDto, CreateClassroomDto, JoinCodeDto, UpdateClassroomDto, JoinDto, JoinResponseDto, MemberDto, OverviewDto, ProgressDto, UpdateMemberDto,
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
  @Patch(':id')
  @ApiOkResponse({ type: ClassroomMineDto })
  update(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateClassroomDto) {
    return this.classrooms.update(u.id, id, dto);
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
  @Patch(':id/members/:studentId')
  @ApiOkResponse({ type: MemberDto })
  updateMember(
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Body() dto: UpdateMemberDto,
  ) {
    return this.classrooms.updateMember(u.id, id, studentId, dto);
  }

  @Roles('ESTUDIANTE')
  @Get(':id/overview')
  @ApiOkResponse({ type: OverviewDto })
  overview(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.classrooms.overview(u.id, id);
  }

  @Roles('ESTUDIANTE')
  @Get(':id/classmates/:studentId')
  @ApiOkResponse({ type: ClassmateProfileDto })
  classmate(
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('studentId', ParseUUIDPipe) studentId: string,
  ) {
    return this.classrooms.classmateProfile(u.id, id, studentId);
  }

  @Roles('ESTUDIANTE')
  @Delete(':id/membership')
  @HttpCode(204)
  async leave(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    await this.classrooms.leave(u.id, id);
  }

  @Roles('PROFESOR')
  @Get(':id/progress')
  @ApiOkResponse({ type: ProgressDto })
  progress(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.classrooms.progress(u.id, id);
  }
}
