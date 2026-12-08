import { Module } from '@nestjs/common';
import { BadgesModule } from '../badges/badges.module';
import { UsersModule } from '../users/users.module';
import { ProfileCatalogService } from './profile-catalog.service';
import { ProfileController } from './profile.controller';

@Module({
  imports: [UsersModule, BadgesModule],
  controllers: [ProfileController],
  providers: [ProfileCatalogService],
  exports: [ProfileCatalogService],
})
export class ProfileModule {}
