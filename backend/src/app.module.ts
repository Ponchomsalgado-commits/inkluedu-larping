import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ThrottlerModule } from '@nestjs/throttler';
import { ActivitiesModule } from './activities/activities.module';
import { AssignmentsModule } from './assignments/assignments.module';
import { AttemptsModule } from './attempts/attempts.module';
import { AuthModule } from './auth/auth.module';
import { BadgesModule } from './badges/badges.module';
import { CatalogModule } from './catalog/catalog.module';
import { ProblemDetailsFilter } from './common/filters/problem-details.filter';
import { JwtAuthGuard, RolesGuard } from './common/guards/auth.guards';
import { APP_CONFIG, AppConfig } from './config';
import { AppConfigModule } from './config.module';
import { ClassroomsModule } from './classrooms/classrooms.module';
import { HealthModule } from './health/health.module';
import { MailModule } from './mail/mail.module';
import { MediaModule } from './media/media.module';
import { PrismaModule } from './prisma/prisma.module';
import { ProfileModule } from './profile/profile.module';
import { TemplatesModule } from './templates/templates.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    AppConfigModule,
    PrismaModule,
    MailModule,
    EventEmitterModule.forRoot(),
    // El ThrottlerGuard se aplica solo en login, registro y unión por código (@UseGuards).
    ThrottlerModule.forRootAsync({
      inject: [APP_CONFIG],
      useFactory: (cfg: AppConfig) => [{ ttl: cfg.throttleTtlMs, limit: cfg.throttleLimit }],
    }),
    AuthModule,
    UsersModule,
    ProfileModule,
    TemplatesModule,
    ActivitiesModule,
    MediaModule,
    ClassroomsModule,
    AssignmentsModule,
    AttemptsModule,
    BadgesModule,
    HealthModule,
    CatalogModule,
  ],
  providers: [
    { provide: APP_FILTER, useClass: ProblemDetailsFilter },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}
