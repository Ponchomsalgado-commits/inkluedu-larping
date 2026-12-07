import { Module } from '@nestjs/common';
import { ClassroomsModule } from '../classrooms/classrooms.module';
import { BadgesController } from './badges.controller';
import { BadgesService } from './badges.service';

@Module({ imports: [ClassroomsModule], controllers: [BadgesController], providers: [BadgesService], exports: [BadgesService] })
export class BadgesModule {}
