import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module';
import { ProfileCatalogService } from './profile-catalog.service';
import { ProfileController } from './profile.controller';

@Module({
  imports: [UsersModule],
  controllers: [ProfileController],
  providers: [ProfileCatalogService],
  exports: [ProfileCatalogService],
})
export class ProfileModule {}
