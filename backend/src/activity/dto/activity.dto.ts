import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ActivitySource,
  CardioActivityType,
  CardioIntensity,
} from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class ActivityDateQueryDto {
  @ApiPropertyOptional({ example: '2026-12-02' })
  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'date must be in YYYY-MM-DD format',
  })
  date?: string;
}

export class ActivitySummaryQueryDto {
  @ApiPropertyOptional({ enum: ['7d', '30d'], default: '7d' })
  @IsOptional()
  @IsIn(['7d', '30d'])
  range?: '7d' | '30d';

  @ApiPropertyOptional({ example: '2026-12-02' })
  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'endDate must be in YYYY-MM-DD format',
  })
  endDate?: string;
}

export class UpsertDailyActivityDto {
  @ApiProperty({ example: '2026-12-02' })
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'date must be in YYYY-MM-DD format',
  })
  date: string;

  @ApiProperty({ example: 8500 })
  @IsInt()
  @Min(0)
  @Max(150000)
  steps: number;

  @ApiPropertyOptional({ example: 45 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1440)
  activeMinutes?: number;

  @ApiPropertyOptional({ example: 6.4 })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(500)
  distanceKm?: number;

  @ApiPropertyOptional({ example: 8000 })
  @IsOptional()
  @IsInt()
  @Min(500)
  @Max(100000)
  stepGoal?: number;

  @ApiPropertyOptional({ example: 320 })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(10000)
  estimatedActiveKcal?: number;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  includesCardioBurn?: boolean;

  @ApiPropertyOptional({ enum: ActivitySource, default: 'MANUAL' })
  @IsOptional()
  @IsEnum(ActivitySource)
  source?: ActivitySource;

  @ApiPropertyOptional({ maxLength: 128 })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  externalHash?: string;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

export class LogCardioSessionDto {
  @ApiProperty({ enum: CardioActivityType, example: 'RUNNING' })
  @IsEnum(CardioActivityType)
  activityType: CardioActivityType;

  @ApiPropertyOptional({ enum: CardioIntensity, default: 'MODERATE' })
  @IsOptional()
  @IsEnum(CardioIntensity)
  intensity?: CardioIntensity;

  @ApiProperty({ example: '2026-12-02T07:00:00.000Z' })
  @IsDateString()
  startedAt: string;

  @ApiProperty({ example: '2026-12-02T07:40:00.000Z' })
  @IsDateString()
  endedAt: string;

  @ApiPropertyOptional({ example: 5.2 })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(500)
  distanceKm?: number;

  @ApiPropertyOptional({ example: 148 })
  @IsOptional()
  @IsInt()
  @Min(30)
  @Max(240)
  avgHeartRateBpm?: number;

  @ApiPropertyOptional({ example: 350 })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(10000)
  caloriesBurnedOverride?: number;

  @ApiPropertyOptional({ enum: ActivitySource, default: 'MANUAL' })
  @IsOptional()
  @IsEnum(ActivitySource)
  source?: ActivitySource;

  @ApiPropertyOptional({ maxLength: 128 })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  externalHash?: string;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  allowOverlapOverride?: boolean;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

export class CardioHistoryQueryDto {
  @ApiPropertyOptional({ example: '2026-11-01' })
  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'startDate must be in YYYY-MM-DD format',
  })
  startDate?: string;

  @ApiPropertyOptional({ example: '2026-12-02' })
  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'endDate must be in YYYY-MM-DD format',
  })
  endDate?: string;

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
