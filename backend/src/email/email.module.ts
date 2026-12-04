import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import {
  ConfiguredEmailTransport,
  EmailDeliveryService,
} from './email-delivery.service';

@Module({
  imports: [ConfigModule],
  providers: [
    ConfiguredEmailTransport,
    {
      provide: 'EMAIL_TRANSPORT',
      useExisting: ConfiguredEmailTransport,
    },
    EmailDeliveryService,
  ],
  exports: [EmailDeliveryService],
})
export class EmailModule {}
