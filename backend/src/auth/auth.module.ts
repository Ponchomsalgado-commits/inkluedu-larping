import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { APP_CONFIG, AppConfig } from '../config';
import { UsersModule } from '../users/users.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { EMAIL_CODES_STORE, EmailCodesService, PrismaEmailCodesStore } from './email-codes.service';

@Global()
@Module({
  imports: [
    UsersModule,
    JwtModule.registerAsync({
      inject: [APP_CONFIG],
      useFactory: (cfg: AppConfig) => ({ secret: cfg.jwtSecret, signOptions: { expiresIn: cfg.accessTtl as any } }),
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, EmailCodesService, { provide: EMAIL_CODES_STORE, useClass: PrismaEmailCodesStore }],
  exports: [JwtModule, UsersModule],
})
export class AuthModule {}
