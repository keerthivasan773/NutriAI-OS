import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { PrismaModule } from '../prisma/prisma.module';
import { CommonModule } from '../common/common.module';
import { FoodsController } from './foods.controller';
import { FoodsService } from './foods.service';
import { FoodsSeedService } from './foods-seed.service';

@Module({
  imports: [
    PrismaModule,
    CommonModule,
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 60 }]),
  ],
  controllers: [FoodsController],
  providers: [FoodsService, FoodsSeedService],
  exports: [FoodsService],
})
export class FoodsModule {}
