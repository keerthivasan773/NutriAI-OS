import { IsString, IsNotEmpty, IsNumber, IsDateString, IsOptional, ValidateNested, IsArray, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateFoodDto {
  @ApiProperty({ example: 'Apple' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: 95 })
  @IsNumber()
  @Min(0)
  calories: number;

  @ApiProperty({ example: 0.5 })
  @IsNumber()
  @Min(0)
  protein: number;

  @ApiProperty({ example: 25 })
  @IsNumber()
  @Min(0)
  carbs: number;

  @ApiProperty({ example: 0.3 })
  @IsNumber()
  @Min(0)
  fat: number;

  @ApiProperty({ example: 1 })
  @IsNumber()
  @Min(0)
  servingSize: number;

  @ApiProperty({ example: 'medium' })
  @IsString()
  @IsNotEmpty()
  servingUnit: string;
}

export class CreateMealDto {
  @ApiProperty({ example: 'BREAKFAST' })
  @IsString()
  @IsNotEmpty()
  mealType: string;

  @ApiProperty({ example: '2026-08-12T08:00:00.000Z' })
  @IsDateString()
  timestamp: string;

  @ApiProperty({ type: [CreateFoodDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateFoodDto)
  foods: CreateFoodDto[];
}

export class CreateWaterLogDto {
  @ApiProperty({ example: 500 })
  @IsNumber()
  @Min(1)
  amount: number;

  @ApiProperty({ example: 'ml' })
  @IsString()
  unit: string;

  @ApiProperty({ example: '2026-08-12T10:00:00.000Z' })
  @IsDateString()
  timestamp: string;
}
