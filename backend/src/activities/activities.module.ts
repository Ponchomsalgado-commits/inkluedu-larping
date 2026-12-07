import { Module } from '@nestjs/common';
import { MediaModule } from '../media/media.module';
import { TemplatesModule } from '../templates/templates.module';
import { ActivitiesController } from './activities.controller';
import { ActivitiesService } from './activities.service';

@Module({
  imports: [TemplatesModule, MediaModule],
  controllers: [ActivitiesController],
  providers: [ActivitiesService],
  exports: [ActivitiesService],
})
export class ActivitiesModule {}
