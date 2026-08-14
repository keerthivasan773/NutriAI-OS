import {
  IsString,
  IsNotEmpty,
  IsNumber,
  Min,
  Max,
  IsArray,
  ValidateNested,
  IsOptional,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class DetectedFoodDto {
  @ApiProperty({ example: 'Grilled Chicken Breast' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: 150 })
  @IsNumber()
  @Min(0)
  estimatedQuantity: number;

  @ApiProperty({ example: 'g' })
  @IsString()
  @IsNotEmpty()
  unit: string;

  @ApiProperty({ example: 240 })
  @IsNumber()
  @Min(0)
  calories: number;

  @ApiProperty({ example: 46 })
  @IsNumber()
  @Min(0)
  protein: number;

  @ApiProperty({ example: 0 })
  @IsNumber()
  @Min(0)
  carbs: number;

  @ApiProperty({ example: 5 })
  @IsNumber()
  @Min(0)
  fat: number;

  @ApiProperty({ example: 0.95 })
  @IsNumber()
  @Min(0)
  @Max(1)
  confidence: number;
}

export class MealAnalysisResponseDto {
  @ApiProperty({ example: 'Grilled Chicken Salad' })
  @IsString()
  @IsNotEmpty()
  mealName: string;

  @ApiProperty({ example: 'LUNCH' })
  @IsString()
  @IsNotEmpty()
  mealType: string;

  @ApiProperty({ type: [DetectedFoodDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DetectedFoodDto)
  foods: DetectedFoodDto[];

  @ApiProperty({ example: 270 })
  @IsNumber()
  @Min(0)
  totalCalories: number;

  @ApiProperty({ example: 48 })
  @IsNumber()
  @Min(0)
  totalProtein: number;

  @ApiProperty({ example: 5 })
  @IsNumber()
  @Min(0)
  totalCarbs: number;

  @ApiProperty({ example: 5.5 })
  @IsNumber()
  @Min(0)
  totalFat: number;

  @ApiProperty({ example: 0.92 })
  @IsNumber()
  @Min(0)
  @Max(1)
  confidence: number;

  @ApiPropertyOptional({ example: 'Estimated from visible chicken and greens' })
  @IsOptional()
  @IsString()
  notes?: string;
}
