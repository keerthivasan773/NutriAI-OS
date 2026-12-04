import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { PrismaModule } from '../prisma/prisma.module';
import { CommonModule } from '../common/common.module';
import { AiModule } from '../ai/ai.module';
import { TransformationController } from './transformation.controller';
import { TransformationService } from './transformation.service';

@Module({
  imports: [
    PrismaModule,
    CommonModule,
    AiModule,
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 20 }]),
  ],
  controllers: [TransformationController],
  providers: [TransformationService],
  exports: [TransformationService],
})
export class TransformationModule {}
