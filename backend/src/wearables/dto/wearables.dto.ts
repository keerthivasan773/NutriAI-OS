import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  CardioActivityType,
  CardioIntensity,
  WearableConnectionStatus,
  WearableProvider,
} from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class ConfigureWearableConnectionDto {
  @ApiProperty({ enum: WearableProvider })
  @IsEnum(WearableProvider)
  provider!: WearableProvider;

  @ApiPropertyOptional({ enum: WearableConnectionStatus })
  @IsOptional()
  @IsEnum(WearableConnectionStatus)
  status?: WearableConnectionStatus;

  @ApiPropertyOptional({ example: 'Apple Watch Series 10', maxLength: 80 })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(80)
  deviceLabel?: string;

  @ApiPropertyOptional({ type: [String], example: ['STEPS', 'CARDIO', 'WEIGHT'] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(3)
  @IsIn(['STEPS', 'CARDIO', 'WEIGHT'], { each: true })
  scopes?: Array<'STEPS' | 'CARDIO' | 'WEIGHT'>;

  @ApiPropertyOptional({ maxLength: 512, description: 'Optional provider sync secret (encrypted at rest, never echoed)' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(512)
  syncToken?: string;
}

export class WearableDailyActivityItemDto {
  @ApiProperty({ example: '2026-12-03' })
  @Transform(trimString)
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'date must be YYYY-MM-DD' })
  date!: string;

  @ApiProperty({ example: 9420 })
  @IsInt()
  @Min(0)
  @Max(150000)
  steps!: number;

  @ApiPropertyOptional({ example: 52 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1440)
  activeMinutes?: number;

  @ApiPropertyOptional({ example: 7.1 })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(300)
  distanceKm?: number;

  @ApiPropertyOptional({ example: 320 })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(12000)
  estimatedActiveKcal?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  includesCardioBurn?: boolean;

  @ApiPropertyOptional({ maxLength: 120 })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(120)
  externalHash?: string;
}

export class WearableCardioSessionItemDto {
  @ApiProperty({ enum: CardioActivityType })
  @IsEnum(CardioActivityType)
  activityType!: CardioActivityType;

  @ApiPropertyOptional({ enum: CardioIntensity })
  @IsOptional()
  @IsEnum(CardioIntensity)
  intensity?: CardioIntensity;

  @ApiProperty({ example: '2026-12-03T06:00:00.000Z' })
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  startedAt!: string;

  @ApiProperty({ example: '2026-12-03T06:35:00.000Z' })
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  endedAt!: string;

  @ApiPropertyOptional({ example: 5.2 })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(300)
  distanceKm?: number;

  @ApiPropertyOptional({ example: 148 })
  @IsOptional()
  @IsInt()
  @Min(40)
  @Max(240)
  avgHeartRateBpm?: number;

  @ApiPropertyOptional({ example: 360 })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(10000)
  caloriesBurnedOverride?: number;

  @ApiPropertyOptional({ maxLength: 120 })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(120)
  externalHash?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  allowOverlapOverride?: boolean;
}

export class WearableWeightEntryItemDto {
  @ApiProperty({ example: '2026-12-03' })
  @Transform(trimString)
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'date must be YYYY-MM-DD' })
  date!: string;

  @ApiProperty({ example: 74.1 })
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(20)
  @Max(882)
  weight!: number;

  @ApiPropertyOptional({ enum: ['KG', 'LB'], default: 'KG' })
  @IsOptional()
  @IsIn(['KG', 'LB'])
  weightUnit?: 'KG' | 'LB';

  @ApiPropertyOptional({ maxLength: 240 })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(240)
  note?: string;
}

export class ImportWearableDataDto {
  @ApiProperty({ enum: WearableProvider })
  @IsEnum(WearableProvider)
  provider!: WearableProvider;

  @ApiPropertyOptional({ enum: ['JSON', 'CSV'], default: 'JSON' })
  @IsOptional()
  @IsIn(['JSON', 'CSV'])
  format?: 'JSON' | 'CSV';

  @ApiPropertyOptional({ maxLength: 524288 })
  @IsOptional()
  @IsString()
  @MaxLength(524288)
  csvPayload?: string;

  @ApiPropertyOptional({ type: [WearableDailyActivityItemDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(90)
  @ValidateNested({ each: true })
  @Type(() => WearableDailyActivityItemDto)
  dailyActivity?: WearableDailyActivityItemDto[];

  @ApiPropertyOptional({ type: [WearableCardioSessionItemDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => WearableCardioSessionItemDto)
  cardioSessions?: WearableCardioSessionItemDto[];

  @ApiPropertyOptional({ type: [WearableWeightEntryItemDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(90)
  @ValidateNested({ each: true })
  @Type(() => WearableWeightEntryItemDto)
  weightEntries?: WearableWeightEntryItemDto[];
}

export class ConnectGoogleFitDto {
  @ApiProperty({ maxLength: 2048, description: 'OAuth access token (encrypted at rest, never echoed)' })
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(2048)
  accessToken!: string;

  @ApiPropertyOptional({ maxLength: 2048, description: 'Optional OAuth refresh token (encrypted at rest)' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(2048)
  refreshToken?: string;

  @ApiPropertyOptional({ example: 3599, minimum: 60, maximum: 86400 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(60)
  @Max(86400)
  expiresIn?: number;

  @ApiPropertyOptional({ example: 'Google Fit Account', maxLength: 80 })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(80)
  deviceLabel?: string;
}

export class SyncGoogleFitDto {
  @ApiPropertyOptional({ example: '2026-11-28', description: 'Optional start date (YYYY-MM-DD)' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'startDate must be YYYY-MM-DD' })
  startDate?: string;

  @ApiPropertyOptional({ example: '2026-12-04', description: 'Optional end date (YYYY-MM-DD)' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'endDate must be YYYY-MM-DD' })
  endDate?: string;
}
