import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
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
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { DietaryTag, FoodCuisine } from '../domain/food.types';

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

const trimStringArray = ({ value }: { value: unknown }) =>
  Array.isArray(value)
    ? value.map((item) => (typeof item === 'string' ? item.trim() : item))
    : value;

const toBoolean = ({ value }: { value: unknown }) => {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const lower = value.trim().toLowerCase();
    if (lower === 'true' || lower === '1') return true;
    if (lower === 'false' || lower === '0') return false;
  }
  return value;
};

const toInt = ({ value }: { value: unknown }) => {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value === 'number') return value;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (/^-?\d+$/.test(trimmed)) {
      return Number.parseInt(trimmed, 10);
    }
  }
  return value;
};

const toFloat = ({ value }: { value: unknown }) => {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value === 'number') return value;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (/^-?\d+(\.\d+)?$/.test(trimmed)) {
      return Number.parseFloat(trimmed);
    }
  }
  return value;
};

export class SearchFoodsQueryDto {
  @ApiPropertyOptional({ maxLength: 80, example: 'dal' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(80)
  q?: string;

  @ApiPropertyOptional({ enum: FoodCuisine })
  @IsOptional()
  @IsEnum(FoodCuisine)
  cuisine?: FoodCuisine;

  @ApiPropertyOptional({ enum: DietaryTag })
  @IsOptional()
  @IsEnum(DietaryTag)
  dietaryTag?: DietaryTag;

  @ApiPropertyOptional({ type: Boolean })
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  favoritesOnly?: boolean;

  @ApiPropertyOptional({ type: Boolean })
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  recentOnly?: boolean;

  @ApiPropertyOptional({ type: Boolean })
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  customOnly?: boolean;

  @ApiPropertyOptional({ type: Boolean })
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  respectProfile?: boolean;

  @ApiPropertyOptional({ default: 25, minimum: 1, maximum: 50 })
  @IsOptional()
  @Transform(toInt)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number;

  @ApiPropertyOptional({ default: 0, minimum: 0 })
  @IsOptional()
  @Transform(toInt)
  @IsInt()
  @Min(0)
  @Max(5000)
  offset?: number;
}

export class CommonServingDto {
  @ApiProperty({ example: '1 katori' })
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  label!: string;

  @ApiPropertyOptional({ example: 'katori' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(30)
  unit?: string;

  @ApiProperty({ example: 150, minimum: 0.1, maximum: 5000 })
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0.1)
  @Max(5000)
  grams!: number;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}

export class CreateCustomFoodDto {
  @ApiProperty({ example: 'Homemade Moong Chilla' })
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name!: string;

  @ApiPropertyOptional({ type: [String], example: ['Moong Crepe'] })
  @IsOptional()
  @Transform(trimStringArray)
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  @MinLength(1, { each: true })
  @MaxLength(80, { each: true })
  aliases?: string[];

  @ApiPropertyOptional({ enum: FoodCuisine, default: FoodCuisine.GLOBAL })
  @IsOptional()
  @IsEnum(FoodCuisine)
  cuisine?: FoodCuisine;

  @ApiPropertyOptional({ example: 'PREPARED_DISH', default: 'CUSTOM' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  category?: string;

  @ApiPropertyOptional({ example: '8901491100205', description: 'Optional 8-14 digit numeric EAN/UPC/GTIN barcode' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @Matches(/^\d{8,14}$/, { message: 'barcode must be 8 to 14 numeric digits' })
  barcode?: string;

  @ApiPropertyOptional({ example: 'Quaker', maxLength: 80 })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  brandName?: string;

  @ApiProperty({ example: 160, minimum: 0, maximum: 1000 })
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(1000)
  caloriesPer100g!: number;

  @ApiProperty({ example: 9.5, minimum: 0, maximum: 100 })
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(100)
  proteinPer100g!: number;

  @ApiProperty({ example: 21.0, minimum: 0, maximum: 100 })
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(100)
  carbsPer100g!: number;

  @ApiProperty({ example: 4.0, minimum: 0, maximum: 100 })
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(100)
  fatPer100g!: number;

  @ApiPropertyOptional({ nullable: true, minimum: 0, maximum: 100 })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(100)
  fiberPer100g?: number | null;

  @ApiPropertyOptional({ nullable: true, minimum: 0, maximum: 100 })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(100)
  sugarPer100g?: number | null;

  @ApiPropertyOptional({ nullable: true, minimum: 0, maximum: 40000 })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(40000)
  sodiumMgPer100g?: number | null;

  @ApiPropertyOptional({ type: [String], example: ['DAIRY'] })
  @IsOptional()
  @Transform(trimStringArray)
  @IsArray()
  @ArrayMaxSize(15)
  @IsString({ each: true })
  @MinLength(1, { each: true })
  @MaxLength(40, { each: true })
  allergens?: string[];

  @ApiPropertyOptional({ enum: DietaryTag, isArray: true })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsEnum(DietaryTag, { each: true })
  dietaryTags?: DietaryTag[];

  @ApiPropertyOptional({ type: [CommonServingDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => CommonServingDto)
  commonServings?: CommonServingDto[];
}

export class ToggleFavoriteDto {
  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  isFavorite?: boolean;
}

export class RecipeIngredientDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  foodItemId?: string;

  @ApiProperty({ example: 'Paneer' })
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name!: string;

  @ApiProperty({ example: 100, minimum: 0.01, maximum: 10000 })
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0.01)
  @Max(10000)
  grams!: number;

  @ApiPropertyOptional({ example: '100g' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(60)
  servingLabel?: string;

  @ApiProperty({ example: 265, minimum: 0, maximum: 20000 })
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(20000)
  calories!: number;

  @ApiProperty({ example: 18.3, minimum: 0, maximum: 2000 })
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(2000)
  protein!: number;

  @ApiProperty({ example: 3.2, minimum: 0, maximum: 2000 })
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(2000)
  carbs!: number;

  @ApiProperty({ example: 20.5, minimum: 0, maximum: 2000 })
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(2000)
  fat!: number;

  @ApiPropertyOptional({ nullable: true, minimum: 0, maximum: 1000 })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(1000)
  fiber?: number | null;
}

export class CreateCustomRecipeDto {
  @ApiProperty({ example: 'High-Protein Paneer Bowl' })
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name!: string;

  @ApiProperty({ example: 2, minimum: 0.01, maximum: 100 })
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0.01)
  @Max(100)
  servings!: number;

  @ApiPropertyOptional({ example: 'Toss paneer with steamed veggies and spices.' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(2000)
  instructions?: string;

  @ApiProperty({ type: [RecipeIngredientDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => RecipeIngredientDto)
  ingredients!: RecipeIngredientDto[];
}

export class SubstitutesQueryDto {
  @ApiPropertyOptional({ default: 100, minimum: 1, maximum: 2000 })
  @IsOptional()
  @Transform(toFloat)
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(1)
  @Max(2000)
  grams?: number;

  @ApiPropertyOptional({ enum: ['balanced', 'protein', 'calories'], default: 'balanced' })
  @IsOptional()
  @IsIn(['balanced', 'protein', 'calories'])
  goal?: 'balanced' | 'protein' | 'calories';

  @ApiPropertyOptional({ default: 5, minimum: 1, maximum: 15 })
  @IsOptional()
  @Transform(toInt)
  @IsInt()
  @Min(1)
  @Max(15)
  limit?: number;
}
