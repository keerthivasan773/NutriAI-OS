import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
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

export class RecoveryQueryDto {
  @ApiPropertyOptional({ enum: ['7d', '30d'], default: '7d' })
  @IsOptional()
  @IsIn(['7d', '30d'])
  range?: '7d' | '30d';

  @ApiPropertyOptional({ example: '2026-12-02' })
  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'date must be in YYYY-MM-DD format',
  })
  date?: string;
}

export class UpsertRecoveryLogDto {
  @ApiProperty({ example: '2026-12-02' })
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'date must be in YYYY-MM-DD format',
  })
  date: string;

  @ApiProperty({ example: 7.5 })
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(24)
  sleepHours: number;

  @ApiProperty({ minimum: 1, maximum: 5, example: 4 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5)
  sleepQuality: number;

  @ApiProperty({ minimum: 1, maximum: 5, example: 2 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5)
  sorenessScore: number;

  @ApiProperty({ minimum: 1, maximum: 5, example: 2 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5)
  stressScore: number;

  @ApiProperty({ minimum: 1, maximum: 5, example: 4 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5)
  energyScore: number;

  @ApiPropertyOptional({ minimum: 30, maximum: 200 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(30)
  @Max(200)
  restingHeartRateBpm?: number;

  @ApiPropertyOptional({ type: [String], example: ['LOWER_BACK'] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(8)
  @IsString({ each: true })
  @MaxLength(40, { each: true })
  painAreas?: string[];

  @ApiPropertyOptional({ minimum: 1, maximum: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10)
  painSeverity?: number;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  sharpPain?: boolean;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

export class ReportInjuryDto {
  @ApiPropertyOptional({ example: '2026-12-02' })
  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'date must be in YYYY-MM-DD format',
  })
  date?: string;

  @ApiProperty({ type: [String], example: ['SHOULDER'] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(8)
  @IsString({ each: true })
  @MaxLength(40, { each: true })
  painAreas: string[];

  @ApiProperty({ minimum: 1, maximum: 10, example: 7 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10)
  painSeverity: number;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  sharpPain?: boolean;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}
