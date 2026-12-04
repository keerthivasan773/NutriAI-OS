import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { CommonModule } from '../common/common.module';
import { PrismaModule } from '../prisma/prisma.module';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';
import { VapidNodePushTransport } from './push-transport';

@Module({
  imports: [
    PrismaModule,
    CommonModule,
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 30 }]),
  ],
  controllers: [NotificationsController],
  providers: [
    NotificationsService,
    VapidNodePushTransport,
    {
      provide: 'PUSH_TRANSPORT',
      useExisting: VapidNodePushTransport,
    },
  ],
  exports: [NotificationsService],
})
export class NotificationsModule {}
