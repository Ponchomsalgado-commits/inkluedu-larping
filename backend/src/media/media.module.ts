import { Module } from '@nestjs/common';
import { APP_CONFIG, AppConfig } from '../config';
import { MediaController } from './media.controller';
import { MediaService } from './media.service';
import { LocalStorageService } from './storage/local.storage';
import { S3StorageService } from './storage/s3.storage';
import { STORAGE } from './storage/storage.service';

@Module({
  controllers: [MediaController],
  providers: [
    {
      provide: STORAGE,
      inject: [APP_CONFIG],
      useFactory: (cfg: AppConfig) => (cfg.storageDriver === 'local' ? new LocalStorageService(cfg) : new S3StorageService(cfg)),
    },
    MediaService,
  ],
  exports: [MediaService, STORAGE],
})
export class MediaModule {}
