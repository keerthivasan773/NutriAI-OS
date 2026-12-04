import { Module } from '@nestjs/common';
import { CommonModule } from '../common/common.module';
import { PrismaModule } from '../prisma/prisma.module';
import { ExercisesController } from './exercises.controller';
import { ExercisesSeedService } from './exercises-seed.service';
import { ExercisesService } from './exercises.service';

@Module({
  imports: [PrismaModule, CommonModule],
  controllers: [ExercisesController],
  providers: [ExercisesService, ExercisesSeedService],
  exports: [ExercisesService, ExercisesSeedService],
})
export class ExercisesModule {}
