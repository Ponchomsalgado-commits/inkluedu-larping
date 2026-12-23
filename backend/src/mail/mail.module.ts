import { Global, Module } from '@nestjs/common';
import { APP_CONFIG, AppConfig } from '../config';
import { createMailService } from './mail.providers';
import { MAIL_SERVICE } from './mail.service';

@Global()
@Module({
  providers: [{ provide: MAIL_SERVICE, inject: [APP_CONFIG], useFactory: (cfg: AppConfig) => createMailService(cfg) }],
  exports: [MAIL_SERVICE],
})
export class MailModule {}
