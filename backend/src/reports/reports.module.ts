import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { PrismaModule } from '../prisma/prisma.module';
import { CommonModule } from '../common/common.module';
import { AiModule } from '../ai/ai.module';
import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';
import { PdfRendererService } from './pdf-renderer.service';

@Module({
  imports: [
    PrismaModule,
    CommonModule,
    AiModule,
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 20 }]),
  ],
  controllers: [ReportsController],
  providers: [ReportsService, PdfRendererService],
  exports: [ReportsService],
})
export class ReportsModule {}
