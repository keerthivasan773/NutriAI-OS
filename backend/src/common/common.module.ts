import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { IdempotencyService } from './services/idempotency.service';
import { RolesGuard } from './guards/roles.guard';

@Module({
  imports: [PrismaModule],
  providers: [IdempotencyService, RolesGuard],
  exports: [IdempotencyService, RolesGuard],
})
export class CommonModule {}
