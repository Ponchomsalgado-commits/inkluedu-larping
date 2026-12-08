import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser, Roles } from '../common/decorators';
import { ActivitiesService } from './activities.service';
import { ActivityDetailDto, ActivitySummaryDto, CreateActivityDto, ListActivitiesQuery, UpdateActivityDto } from './dto/activity.dto';

@ApiTags('activities')
@ApiBearerAuth()
@Roles('PROFESOR')
@Controller('activities')
export class ActivitiesController {
  constructor(private readonly activities: ActivitiesService) {}

  @Get()
  @ApiOkResponse({ type: [ActivitySummaryDto] })
  list(@CurrentUser() u: AuthUser, @Query() q: ListActivitiesQuery) {
    return this.activities.list(u.id, q.archived === 'true');
  }

  @Get(':id')
  @ApiOkResponse({ type: ActivityDetailDto })
  get(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.activities.get(u.id, id);
  }

  @Post()
  @ApiCreatedResponse({ type: ActivityDetailDto })
  create(@CurrentUser() u: AuthUser, @Body() dto: CreateActivityDto) {
    return this.activities.create(u.id, dto);
  }

  @Patch(':id')
  @ApiOkResponse({ type: ActivityDetailDto })
  update(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateActivityDto) {
    return this.activities.update(u.id, id, dto);
  }

  @Post(':id/archive')
  @HttpCode(204)
  async archive(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    await this.activities.archive(u.id, id);
  }

  @Post(':id/unarchive')
  @HttpCode(204)
  async unarchive(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    await this.activities.unarchive(u.id, id);
  }

  @Post(':id/duplicate')
  @ApiCreatedResponse({ type: ActivityDetailDto })
  duplicate(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.activities.duplicate(u.id, id);
  }
}
