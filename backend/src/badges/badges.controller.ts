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
  /** Nivel alcanzado (1..maxLevel). */
  level: number;
  maxLevel: number;
}
export class BadgeCatalogItemDto {
  code: string;
  name: string;
  description: string;
  howTo: string;
  earned: boolean;
  awardedAt: string | null;
  streakCount: number;
  /** Nivel alcanzado; 0 si todavía no la gana. */
  level: number;
  maxLevel: number;
  /** Umbral del siguiente nivel, o null si ya tiene el máximo. */
  nextTarget: number | null;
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

  @Roles('ESTUDIANTE')
  @Get('students/me/badges/all')
  @ApiOkResponse({ type: [BadgeCatalogItemDto] })
  all(@CurrentUser() u: AuthUser) {
    return this.badges.allBadges(u.id);
  }

  @Roles('PROFESOR')
  @Get('classrooms/:id/badges-summary')
  @ApiOkResponse({ type: [BadgeSummaryDto] })
  async summary(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    await this.classrooms.findOwned(u.id, id);
    return this.badges.summary(id);
  }
}
