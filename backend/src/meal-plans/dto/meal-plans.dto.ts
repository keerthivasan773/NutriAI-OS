import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class GenerateMealPlanDto {
  @ApiPropertyOptional({ example: '2026-12-03' })
  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'startDate must be YYYY-MM-DD' })
  startDate?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 7, default: 7 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(7)
  days?: number;

  @ApiPropertyOptional({ minimum: 3, maximum: 6, default: 4 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(3)
  @Max(6)
  mealsPerDay?: number;

  @ApiPropertyOptional({ example: 'SOUTH_INDIAN' })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  cuisinePreference?: string;

  @ApiPropertyOptional({ minimum: 5, maximum: 180, default: 30 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(5)
  @Max(180)
  maxCookingMinutes?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 100000 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(1)
  @Max(100000)
  dailyBudget?: number;

  @ApiPropertyOptional({ example: 'INR' })
  @IsOptional()
  @IsString()
  @MaxLength(10)
  currency?: string;

  @ApiPropertyOptional({ maxLength: 300 })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  notes?: string;
}

export class SubstituteMealSlotDto {
  @ApiPropertyOptional({ maxLength: 240, example: 'Prefer quick high-protein option' })
  @IsOptional()
  @IsString()
  @MaxLength(240)
  reason?: string;

  @ApiPropertyOptional({ minimum: 100, maximum: 2000 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(100)
  @Max(2000)
  targetCalories?: number;
}

export class ToggleGroceryItemDto {
  @ApiProperty({ example: true })
  @IsBoolean()
  isChecked: boolean;
}
