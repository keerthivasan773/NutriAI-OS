import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ExperienceLevel,
  TrainingEnvironment,
  WorkoutSplitType,
} from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class CreateExerciseSetDto {
  @ApiProperty({ example: 1 })
  @IsInt()
  @Min(1)
  @Max(100)
  setNumber: number;

  @ApiProperty({ example: 10 })
  @IsInt()
  @Min(0)
  @Max(500)
  reps: number;

  @ApiProperty({ example: 60.0 })
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(1500)
  weight: number;

  @ApiPropertyOptional({ example: 7.5 })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(10)
  rpe?: number;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  isCompleted?: boolean;
}

export class CreateExerciseDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  catalogItemId?: string;

  @ApiProperty({ example: 'Bench Press' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name: string;

  @ApiProperty({ example: 'Chest' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  muscleGroup: string;

  @ApiProperty({ example: 'BARBELL' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  equipment: string;

  @ApiProperty({ example: 'PUSH' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  movementPattern: string;

  @ApiPropertyOptional({ example: 120 })
  @IsOptional()
  @IsInt()
  @Min(15)
  @Max(600)
  restSeconds?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;

  @ApiProperty({ type: [CreateExerciseSetDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => CreateExerciseSetDto)
  sets: CreateExerciseSetDto[];
}

export class LogWorkoutDto {
  @ApiProperty({ example: 'Upper Body A' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name: string;

  @ApiProperty({ example: '2026-08-13' })
  @IsDateString()
  date: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  planDayId?: string;

  @ApiProperty({ example: 60 })
  @IsInt()
  @Min(1)
  @Max(600)
  duration: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(5000)
  caloriesBurned?: number;

  @ApiPropertyOptional({ enum: ['KG', 'LB'] })
  @IsOptional()
  @IsIn(['KG', 'LB'])
  weightUnit?: 'KG' | 'LB';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;

  @ApiProperty({ type: [CreateExerciseDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(40)
  @ValidateNested({ each: true })
  @Type(() => CreateExerciseDto)
  exercises: CreateExerciseDto[];
}

export class StartWorkoutSessionDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  planDayId?: string;

  @ApiPropertyOptional({ example: 'Custom Push Session' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name?: string;

  @ApiPropertyOptional({ example: '2026-12-02' })
  @IsOptional()
  @IsDateString()
  date?: string;

  @ApiPropertyOptional({ enum: ['KG', 'LB'] })
  @IsOptional()
  @IsIn(['KG', 'LB'])
  weightUnit?: 'KG' | 'LB';

  @ApiPropertyOptional({ type: [CreateExerciseDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(40)
  @ValidateNested({ each: true })
  @Type(() => CreateExerciseDto)
  exercises?: CreateExerciseDto[];
}

export class UpdateWorkoutSessionDto {
  @ApiPropertyOptional({ example: 'Upper Body A' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name?: string;

  @ApiPropertyOptional({ example: 45 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(600)
  duration?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;

  @ApiPropertyOptional({ enum: ['KG', 'LB'] })
  @IsOptional()
  @IsIn(['KG', 'LB'])
  weightUnit?: 'KG' | 'LB';

  @ApiProperty({ type: [CreateExerciseDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(40)
  @ValidateNested({ each: true })
  @Type(() => CreateExerciseDto)
  exercises: CreateExerciseDto[];
}

export class CompleteWorkoutDto {
  @ApiPropertyOptional({ example: 52 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(600)
  durationMinutes?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}

export class CustomPlanDayDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 7 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(7)
  dayNumber?: number;

  @ApiProperty({ example: 'Custom Upper' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  name: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(5)
  @IsString({ each: true })
  @MaxLength(30, { each: true })
  targetMovementPatterns?: string[];

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(12)
  @IsUUID('4', { each: true })
  exerciseCatalogIds?: string[];
}

export class GenerateWorkoutPlanDto {
  @ApiProperty({ enum: WorkoutSplitType, example: 'UPPER_LOWER' })
  @IsEnum(WorkoutSplitType)
  splitType: WorkoutSplitType;

  @ApiProperty({ minimum: 2, maximum: 6, example: 4 })
  @IsInt()
  @Min(2)
  @Max(6)
  daysPerWeek: number;

  @ApiPropertyOptional({ enum: TrainingEnvironment })
  @IsOptional()
  @IsEnum(TrainingEnvironment)
  environment?: TrainingEnvironment;

  @ApiPropertyOptional({ enum: ExperienceLevel })
  @IsOptional()
  @IsEnum(ExperienceLevel)
  experienceLevel?: ExperienceLevel;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(40, { each: true })
  availableEquipment?: string[];

  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  name?: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  activate?: boolean;

  @ApiPropertyOptional({ type: [CustomPlanDayDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(6)
  @ValidateNested({ each: true })
  @Type(() => CustomPlanDayDto)
  customDays?: CustomPlanDayDto[];
}

export class OverloadQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  planDayId?: string;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  exerciseNames?: string;
}

export class ExerciseHistoryQueryDto {
  @ApiProperty({ example: 'Barbell Bench Press' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 50, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number;
}
