import {
  IsString,
  IsNotEmpty,
  IsDateString,
  IsInt,
  IsNumber,
  IsOptional,
  IsArray,
  IsBoolean,
  ValidateNested,
  Min,
  Max,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateExerciseSetDto {
  @ApiProperty({ example: 1 })
  @IsInt()
  @Min(1)
  setNumber: number;

  @ApiProperty({ example: 10 })
  @IsInt()
  @Min(0)
  reps: number;

  @ApiProperty({ example: 60.0 })
  @IsNumber()
  @Min(0)
  weight: number;

  @ApiPropertyOptional({ example: 7.5 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(10)
  rpe?: number;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  isCompleted?: boolean;
}

export class CreateExerciseDto {
  @ApiProperty({ example: 'Bench Press' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: 'Chest' })
  @IsString()
  @IsNotEmpty()
  muscleGroup: string;

  @ApiProperty({ example: 'Barbell' })
  @IsString()
  @IsNotEmpty()
  equipment: string;

  @ApiProperty({ example: 'Push' })
  @IsString()
  @IsNotEmpty()
  movementPattern: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiProperty({ type: [CreateExerciseSetDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateExerciseSetDto)
  sets: CreateExerciseSetDto[];
}

export class LogWorkoutDto {
  @ApiProperty({ example: 'Upper Body A' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: '2026-08-13' })
  @IsDateString()
  date: string;

  @ApiProperty({ example: 60 })
  @IsInt()
  @Min(1)
  duration: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  caloriesBurned?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiProperty({ type: [CreateExerciseDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateExerciseDto)
  exercises: CreateExerciseDto[];
}
