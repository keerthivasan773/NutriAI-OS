import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ExperienceLevel, TrainingEnvironment } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export enum CatalogScopeFilter {
  ALL = 'ALL',
  SYSTEM = 'SYSTEM',
  CUSTOM = 'CUSTOM',
}

export enum ExerciseMovementPatternDto {
  PUSH = 'PUSH',
  PULL = 'PULL',
  LEGS = 'LEGS',
  CORE = 'CORE',
  CARDIO = 'CARDIO',
}

export class CatalogQueryDto {
  @ApiPropertyOptional({ maxLength: 80 })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  q?: string;

  @ApiPropertyOptional({ maxLength: 40 })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  muscleGroup?: string;

  @ApiPropertyOptional({ maxLength: 40 })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  equipment?: string;

  @ApiPropertyOptional({ enum: ExerciseMovementPatternDto })
  @IsOptional()
  @IsEnum(ExerciseMovementPatternDto)
  movementPattern?: ExerciseMovementPatternDto;

  @ApiPropertyOptional({ enum: TrainingEnvironment })
  @IsOptional()
  @IsEnum(TrainingEnvironment)
  environment?: TrainingEnvironment;

  @ApiPropertyOptional({ enum: ExperienceLevel })
  @IsOptional()
  @IsEnum(ExperienceLevel)
  difficulty?: ExperienceLevel;

  @ApiPropertyOptional({ enum: CatalogScopeFilter, default: CatalogScopeFilter.ALL })
  @IsOptional()
  @IsEnum(CatalogScopeFilter)
  scope?: CatalogScopeFilter;

  @ApiPropertyOptional({ minimum: 1, maximum: 50, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number;

  @ApiPropertyOptional({ minimum: 0, maximum: 500, default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(500)
  offset?: number;
}

export class CreateCustomExerciseDto {
  @ApiProperty({ example: 'Zercher Split Squat' })
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(80)
  name: string;

  @ApiPropertyOptional({ type: [String], example: ['Front Rack Split Squat'] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(8)
  @IsString({ each: true })
  @MaxLength(60, { each: true })
  aliases?: string[];

  @ApiProperty({ example: 'Quads' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  primaryMuscle: string;

  @ApiPropertyOptional({ type: [String], example: ['Glutes', 'Core'] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(8)
  @IsString({ each: true })
  @MaxLength(40, { each: true })
  secondaryMuscles?: string[];

  @ApiProperty({ example: 'BARBELL' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  equipment: string;

  @ApiProperty({ enum: ExerciseMovementPatternDto, example: 'LEGS' })
  @IsEnum(ExerciseMovementPatternDto)
  movementPattern: ExerciseMovementPatternDto;

  @ApiPropertyOptional({ isArray: true, enum: TrainingEnvironment, default: ['GYM'] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(3)
  @IsEnum(TrainingEnvironment, { each: true })
  environment?: TrainingEnvironment[];

  @ApiPropertyOptional({ enum: ExperienceLevel, default: 'INTERMEDIATE' })
  @IsOptional()
  @IsEnum(ExperienceLevel)
  difficulty?: ExperienceLevel;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  @MaxLength(240, { each: true })
  instructions?: string[];

  @ApiPropertyOptional({ minimum: 1, maximum: 12, default: 3 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(12)
  defaultSets?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 8 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  defaultRepMin?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 12 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  defaultRepMax?: number;

  @ApiPropertyOptional({ minimum: 15, maximum: 600, default: 90 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(15)
  @Max(600)
  defaultRestSeconds?: number;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  isCompound?: boolean;
}
