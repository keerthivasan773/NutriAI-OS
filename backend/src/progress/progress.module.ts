import { Module } from '@nestjs/common';
import { CommonModule } from '../common/common.module';
import { PrismaModule } from '../prisma/prisma.module';
import { ProgressController } from './progress.controller';
import { ProgressService } from './progress.service';
import { LocalPrivatePhotoStorageService } from './storage/local-private-photo-storage.service';

@Module({
  imports: [PrismaModule, CommonModule],
  controllers: [ProgressController],
  providers: [ProgressService, LocalPrivatePhotoStorageService],
  exports: [ProgressService],
})
export class ProgressModule {}
