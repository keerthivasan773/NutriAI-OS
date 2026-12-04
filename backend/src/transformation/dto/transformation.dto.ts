import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsUUID,
  Max,
  Min,
  Equals,
} from 'class-validator';

export class EvaluateTransformationDto {
  @ApiPropertyOptional({ enum: [14, 21, 28], default: 14 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @IsIn([14, 21, 28])
  windowDays?: number;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  includeAiRationale?: boolean;
}

export class ApplyTransformationAdjustmentDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  assessmentId: string;

  @ApiProperty({ example: true, description: 'Explicit user confirmation required' })
  @IsBoolean()
  @Equals(true, { message: 'confirmAdjustment must be explicitly true to apply targets' })
  confirmAdjustment: boolean;
}

export class DismissTransformationAssessmentDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  assessmentId: string;
}

export class TransformationTimelineQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 50, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number;
}
