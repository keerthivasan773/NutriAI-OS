import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { MealType } from '../../foods/domain/food.types';

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class DateQueryDto {
  @ApiProperty({ example: '2026-08-12' })
  @Transform(trimString)
  @IsString()
  @IsNotEmpty({ message: 'Date is required' })
  @Matches(/^\d{4}-\d{2}-\d{2}(T.*)?$/, {
    message: 'Date must be a valid ISO date string (YYYY-MM-DD)',
  })
  date!: string;
}

export class AnalyticsQueryDto {
  @ApiPropertyOptional({ enum: ['7d', '30d'], default: '7d' })
  @IsOptional()
  @IsIn(['7d', '30d'])
  range?: '7d' | '30d';

  @ApiPropertyOptional({ example: '2026-08-12' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}(T.*)?$/, {
    message: 'endDate must be a valid ISO date string (YYYY-MM-DD)',
  })
  endDate?: string;
}

export class CreateFoodDto {
  @ApiProperty({ example: 'Apple' })
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  name!: string;

  @ApiProperty({ example: 95, minimum: 0, maximum: 20000 })
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(20000)
  calories!: number;

  @ApiProperty({ example: 0.5, minimum: 0, maximum: 2000 })
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(2000)
  protein!: number;

  @ApiProperty({ example: 25, minimum: 0, maximum: 2000 })
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(2000)
  carbs!: number;

  @ApiProperty({ example: 0.3, minimum: 0, maximum: 2000 })
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(2000)
  fat!: number;

  @ApiPropertyOptional({ nullable: true, example: 4.4, minimum: 0, maximum: 1000 })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(1000)
  fiber?: number | null;

  @ApiPropertyOptional({ nullable: true, example: 19, minimum: 0, maximum: 2000 })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(2000)
  sugar?: number | null;

  @ApiPropertyOptional({ nullable: true, example: 2, minimum: 0, maximum: 50000 })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(50000)
  sodium?: number | null;

  @ApiPropertyOptional({ nullable: true, format: 'uuid' })
  @IsOptional()
  @IsUUID()
  catalogItemId?: string | null;

  @ApiProperty({ example: 1, minimum: 0.01, maximum: 10000 })
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0.01)
  @Max(10000)
  servingSize!: number;

  @ApiProperty({ example: 'medium' })
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  servingUnit!: string;
}

export class CreateMealDto {
  @ApiProperty({ enum: MealType, example: MealType.BREAKFAST })
  @IsEnum(MealType)
  mealType!: MealType;

  @ApiProperty({ example: '2026-08-12T08:00:00.000Z' })
  @IsDateString()
  timestamp!: string;

  @ApiProperty({ type: [CreateFoodDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => CreateFoodDto)
  foods!: CreateFoodDto[];
}

export class CreateWaterLogDto {
  @ApiProperty({ example: 500, minimum: 1, maximum: 10000 })
  @IsInt()
  @Min(1)
  @Max(10000)
  amount!: number;

  @ApiProperty({ example: 'ml' })
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  unit!: string;

  @ApiProperty({ example: '2026-08-12T10:00:00.000Z' })
  @IsDateString()
  timestamp!: string;
}

export class UpdateNutritionGoalsDto {
  @ApiProperty({ example: 2100, minimum: 800, maximum: 10000 })
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(800)
  @Max(10000)
  calories!: number;

  @ApiProperty({ example: 155, minimum: 20, maximum: 600 })
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(20)
  @Max(600)
  protein!: number;

  @ApiProperty({ example: 220, minimum: 0, maximum: 1500 })
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(1500)
  carbohydrates!: number;

  @ApiProperty({ example: 65, minimum: 15, maximum: 400 })
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(15)
  @Max(400)
  fat!: number;

  @ApiPropertyOptional({ example: 30, minimum: 5, maximum: 150 })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(5)
  @Max(150)
  fiber?: number;

  @ApiPropertyOptional({ example: 50, minimum: 0, maximum: 500 })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(500)
  sugar?: number;

  @ApiPropertyOptional({ example: 2300, minimum: 200, maximum: 10000 })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(200)
  @Max(10000)
  sodium?: number;

  @ApiPropertyOptional({ example: 2800, minimum: 500, maximum: 10000 })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(500)
  @Max(10000)
  water?: number;
}
