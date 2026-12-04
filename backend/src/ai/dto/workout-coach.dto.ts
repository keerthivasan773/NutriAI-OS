import {
  IsString,
  IsNotEmpty,
  IsInt,
  IsNumber,
  Min,
  Max,
  MaxLength,
  IsArray,
  ArrayMaxSize,
  ValidateNested,
  IsOptional,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class WorkoutCoachRequestDto {
  @ApiPropertyOptional({ example: 'STRENGTH', description: 'Desired workout focus area' })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  focus?: string;

  @ApiPropertyOptional({ example: 45, description: 'Target workout duration in minutes' })
  @IsOptional()
  @IsInt()
  @Min(15)
  @Max(180)
  durationMinutes?: number;

  @ApiPropertyOptional({ example: ['BARBELL', 'DUMBBELL'], type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(12)
  @IsString({ each: true })
  availableEquipment?: string[];

  @ApiPropertyOptional({ example: 'Target upper body pressing strength' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

export class RecommendedExerciseDto {
  @ApiProperty({ example: 'Barbell Bench Press' })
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

  @ApiProperty({ example: 4 })
  @IsInt()
  @Min(1)
  @Max(20)
  recommendedSets: number;

  @ApiProperty({ example: '6-8' })
  @IsString()
  @IsNotEmpty()
  recommendedReps: string;

  @ApiPropertyOptional({ example: 8.0 })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(10)
  targetRpe?: number;

  @ApiProperty({ example: 120 })
  @IsInt()
  @Min(30)
  @Max(600)
  restSeconds: number;

  @ApiProperty({ example: 'Selected based on your recent chest pressing history and strength goal.' })
  @IsString()
  @IsNotEmpty()
  reasoning: string;
}

export class WorkoutRecommendationResponseDto {
  @ApiProperty({ example: 'Upper Body Strength Focus' })
  @IsString()
  @IsNotEmpty()
  title: string;

  @ApiProperty({ example: 'A progressive upper-body session targeting chest, back, and shoulders.' })
  @IsString()
  @IsNotEmpty()
  summary: string;

  @ApiProperty({ example: 'STRENGTH' })
  @IsString()
  @IsNotEmpty()
  focus: string;

  @ApiProperty({ example: 50 })
  @IsInt()
  @Min(15)
  @Max(180)
  estimatedDurationMinutes: number;

  @ApiProperty({ type: [RecommendedExerciseDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RecommendedExerciseDto)
  exercises: RecommendedExerciseDto[];

  @ApiProperty({ type: [String], example: ['Increase weight only if final set remains under RPE 9.'] })
  @IsArray()
  @IsString({ each: true })
  progressionNotes: string[];

  @ApiProperty({ type: [String], example: ['Maintain proper form and warm up thoroughly.'] })
  @IsArray()
  @IsString({ each: true })
  safetyWarnings: string[];

  @ApiProperty({ example: 0.92 })
  @IsNumber()
  @Min(0)
  @Max(1)
  confidence: number;
}
