import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export enum WorkoutAssistMode {
  SWAP_EXERCISE = 'SWAP_EXERCISE',
  ADJUST_FATIGUE = 'ADJUST_FATIGUE',
  FORM_CUE = 'FORM_CUE',
  PROGRESSION = 'PROGRESSION',
}

export class CreateCoachThreadDto {
  @ApiPropertyOptional({ example: 'Plateau & Dinner Planning', maxLength: 120 })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  title?: string;

  @ApiPropertyOptional({ example: 'Why did my weight plateau this week?', maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  initialMessage?: string;
}

export class SendCoachMessageDto {
  @ApiProperty({ example: 'What should I eat for dinner?', maxLength: 2000 })
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  content: string;
}

export class WorkoutAssistRequestDto {
  @ApiProperty({ enum: WorkoutAssistMode, example: WorkoutAssistMode.SWAP_EXERCISE })
  @IsEnum(WorkoutAssistMode)
  mode: WorkoutAssistMode;

  @ApiPropertyOptional({ example: 'Barbell Back Squat', maxLength: 120 })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  exerciseName?: string;

  @ApiPropertyOptional({ type: [String], example: ['DUMBBELL', 'BODYWEIGHT'] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(12)
  @IsString({ each: true })
  equipmentAvailable?: string[];

  @ApiPropertyOptional({ minimum: 1, maximum: 100, example: 65 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  readinessScore?: number;

  @ApiPropertyOptional({ type: [String], example: ['SHOULDER'] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(8)
  @IsString({ each: true })
  painAreas?: string[];

  @ApiPropertyOptional({ example: '45 min dumbbell-only today', maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

export class CoachThreadsQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 30, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(30)
  limit?: number;
}
