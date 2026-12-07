import { Module } from '@nestjs/common';
import { ActivitiesModule } from '../activities/activities.module';
import { ClassroomsModule } from '../classrooms/classrooms.module';
import { MediaModule } from '../media/media.module';
import { AssignmentsController } from './assignments.controller';
import { AssignmentsService } from './assignments.service';

@Module({
  imports: [ActivitiesModule, ClassroomsModule, MediaModule],
  controllers: [AssignmentsController],
  providers: [AssignmentsService],
  exports: [AssignmentsService],
})
export class AssignmentsModule {}
