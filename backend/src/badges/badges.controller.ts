import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { ClassroomsService } from '../classrooms/classrooms.service';
import { AuthUser, CurrentUser, Roles } from '../common/decorators';
import { BadgesService } from './badges.service';

export class StudentBadgeDto {
  code: string;
  name: string;
  description: string;
  awardedAt: string;
  streakCount: number;
}
export class BadgeSummaryDto {
  code: string;
  name: string;
  count: number;
}

@ApiTags('badges')
@ApiBearerAuth()
@Controller()
export class BadgesController {
  constructor(
    private readonly badges: BadgesService,
    private readonly classrooms: ClassroomsService,
  ) {}

  @Roles('ESTUDIANTE')
  @Get('students/me/badges')
  @ApiOkResponse({ type: [StudentBadgeDto] })
  mine(@CurrentUser() u: AuthUser) {
    return this.badges.myBadges(u.id);
  }

  @Roles('PROFESOR')
  @Get('classrooms/:id/badges-summary')
  @ApiOkResponse({ type: [BadgeSummaryDto] })
  async summary(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    await this.classrooms.findOwned(u.id, id);
    return this.badges.summary(id);
  }
}
