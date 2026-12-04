import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ActivitySource,
  BodyFatEstimationMethod,
  ProgressPhotoAngle,
} from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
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

export class WeightRangeQueryDto {
  @ApiPropertyOptional({ enum: ['7d', '30d', '90d', 'all'], default: '30d' })
  @IsOptional()
  @IsIn(['7d', '30d', '90d', 'all'])
  range?: '7d' | '30d' | '90d' | 'all';
}

export class LogWeightDto {
  @ApiPropertyOptional({ example: '2026-12-02' })
  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'date must be in YYYY-MM-DD format',
  })
  date?: string;

  @ApiProperty({ example: 74.2 })
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(20)
  @Max(882)
  weight: number;

  @ApiPropertyOptional({ enum: ['KG', 'LB'], default: 'KG' })
  @IsOptional()
  @IsIn(['KG', 'LB'])
  weightUnit?: 'KG' | 'LB';

  @ApiPropertyOptional({ enum: ActivitySource, default: 'MANUAL' })
  @IsOptional()
  @IsEnum(ActivitySource)
  source?: ActivitySource;

  @ApiPropertyOptional({ maxLength: 240 })
  @IsOptional()
  @IsString()
  @MaxLength(240)
  note?: string;
}

export class MeasurementQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 50, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number;
}

export class LogMeasurementDto {
  @ApiPropertyOptional({ example: '2026-12-02' })
  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'measuredAt must be in YYYY-MM-DD format',
  })
  measuredAt?: string;

  @ApiPropertyOptional({ enum: ['CM', 'IN'], default: 'CM' })
  @IsOptional()
  @IsIn(['CM', 'IN'])
  lengthUnit?: 'CM' | 'IN';

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(5)
  @Max(300)
  waist?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(5)
  @Max(300)
  chest?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(5)
  @Max(300)
  shoulders?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(5)
  @Max(300)
  arms?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(5)
  @Max(300)
  thighs?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(5)
  @Max(300)
  hips?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(5)
  @Max(300)
  neck?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(3)
  @Max(65)
  estimatedBodyFatPct?: number;

  @ApiPropertyOptional({ enum: BodyFatEstimationMethod })
  @IsOptional()
  @IsEnum(BodyFatEstimationMethod)
  estimationMethod?: BodyFatEstimationMethod;
}

export class PhotosQueryDto {
  @ApiPropertyOptional({ enum: ProgressPhotoAngle })
  @IsOptional()
  @IsEnum(ProgressPhotoAngle)
  angle?: ProgressPhotoAngle;
}

export class UploadProgressPhotoDto {
  @ApiProperty({ enum: ProgressPhotoAngle, example: 'FRONT' })
  @IsEnum(ProgressPhotoAngle)
  angle: ProgressPhotoAngle;

  @ApiPropertyOptional({ example: '2026-12-02' })
  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'takenDate must be in YYYY-MM-DD format',
  })
  takenDate?: string;

  @ApiPropertyOptional({ maxLength: 160 })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  lightingNote?: string;

  @ApiPropertyOptional({ maxLength: 160 })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  poseNote?: string;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  isFastedMorning?: boolean;
}

export class PhotoFileQueryDto {
  @ApiProperty({ example: 1796220000 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  expires: number;

  @ApiProperty({ example: 'a'.repeat(64) })
  @IsString()
  @Matches(/^[a-f0-9]{64}$/i, { message: 'Invalid signature format' })
  sig: string;
}
