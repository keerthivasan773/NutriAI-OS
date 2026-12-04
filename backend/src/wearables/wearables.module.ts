import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { ActivityModule } from '../activity/activity.module';
import { CommonModule } from '../common/common.module';
import { PrismaModule } from '../prisma/prisma.module';
import { ProgressModule } from '../progress/progress.module';
import { HttpGoogleFitClient } from './google-fit.client';
import { WearablesController } from './wearables.controller';
import { WearablesService } from './wearables.service';

@Module({
  imports: [
    ConfigModule,
    PrismaModule,
    CommonModule,
    ActivityModule,
    ProgressModule,
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 30 }]),
  ],
  controllers: [WearablesController],
  providers: [
    WearablesService,
    HttpGoogleFitClient,
    {
      provide: 'GOOGLE_FIT_CLIENT',
      useExisting: HttpGoogleFitClient,
    },
  ],
  exports: [WearablesService],
})
export class WearablesModule {}
