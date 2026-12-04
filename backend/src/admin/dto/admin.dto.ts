import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  DietaryTag,
  ExperienceLevel,
  FoodCuisine,
  PlanTier,
  TrainingEnvironment,
  UserRole,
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
  MinLength,
} from 'class-validator';

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

const toBoolean = ({ value }: { value: unknown }) => {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value === 'boolean') return value;
  if (value === 'true' || value === '1') return true;
  if (value === 'false' || value === '0') return false;
  return value;
};

export class AdminPaginationQueryDto {
  @ApiPropertyOptional({ maxLength: 80 })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(80)
  q?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 500, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(500)
  page?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class AdminUsersQueryDto extends AdminPaginationQueryDto {
  @ApiPropertyOptional({ enum: UserRole })
  @IsOptional()
  @IsEnum(UserRole)
  role?: UserRole;

  @ApiPropertyOptional({ enum: PlanTier })
  @IsOptional()
  @IsEnum(PlanTier)
  planTier?: PlanTier;

  @ApiPropertyOptional({ type: Boolean })
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  includeDeleted?: boolean;
}

export class AdminUpdateUserDto {
  @ApiPropertyOptional({ enum: PlanTier })
  @IsOptional()
  @IsEnum(PlanTier)
  planTier?: PlanTier;

  @ApiPropertyOptional({ enum: UserRole })
  @IsOptional()
  @IsEnum(UserRole)
  role?: UserRole;

  @ApiPropertyOptional({ description: 'Set true to soft-delete or false to restore' })
  @IsOptional()
  @IsBoolean()
  isDeleted?: boolean;
}

export class AdminFoodsQueryDto extends AdminPaginationQueryDto {
  @ApiPropertyOptional({ enum: ['ALL', 'GLOBAL', 'CUSTOM'], default: 'ALL' })
  @IsOptional()
  @IsIn(['ALL', 'GLOBAL', 'CUSTOM'])
  scope?: 'ALL' | 'GLOBAL' | 'CUSTOM';

  @ApiPropertyOptional({ type: Boolean })
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  verifiedOnly?: boolean;
}

export class AdminCreateFoodDto {
  @ApiProperty({ example: 'Sprouted Moong Salad' })
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name!: string;

  @ApiPropertyOptional({ enum: FoodCuisine, default: FoodCuisine.PAN_INDIAN })
  @IsOptional()
  @IsEnum(FoodCuisine)
  cuisine?: FoodCuisine;

  @ApiPropertyOptional({ default: 'LENTIL_PULSE' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(60)
  category?: string;

  @ApiPropertyOptional({ example: '8901491100299' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @Matches(/^\d{8,14}$/)
  barcode?: string;

  @ApiPropertyOptional({ maxLength: 80 })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(80)
  brandName?: string;

  @ApiProperty({ example: 105 })
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(1000)
  caloriesPer100g!: number;

  @ApiProperty({ example: 7.5 })
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(100)
  proteinPer100g!: number;

  @ApiProperty({ example: 18.2 })
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(100)
  carbsPer100g!: number;

  @ApiProperty({ example: 0.6 })
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(100)
  fatPer100g!: number;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(15)
  @IsString({ each: true })
  allergens?: string[];

  @ApiPropertyOptional({ enum: DietaryTag, isArray: true })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsEnum(DietaryTag, { each: true })
  dietaryTags?: DietaryTag[];
}

export class AdminUpdateFoodDto {
  @ApiPropertyOptional()
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isVerified?: boolean;

  @ApiPropertyOptional({ description: 'Promote a user custom food to curated global catalog' })
  @IsOptional()
  @IsBoolean()
  promoteToGlobal?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(1000)
  caloriesPer100g?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(100)
  proteinPer100g?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(100)
  carbsPer100g?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(100)
  fatPer100g?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @Matches(/^\d{8,14}$/)
  barcode?: string | null;
}

export class AdminExercisesQueryDto extends AdminPaginationQueryDto {
  @ApiPropertyOptional({ enum: ['ALL', 'GLOBAL', 'CUSTOM'], default: 'ALL' })
  @IsOptional()
  @IsIn(['ALL', 'GLOBAL', 'CUSTOM'])
  scope?: 'ALL' | 'GLOBAL' | 'CUSTOM';
}

export class AdminCreateExerciseDto {
  @ApiProperty({ example: 'Chest-Supported Dumbbell Row' })
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name!: string;

  @ApiProperty({ example: 'Back' })
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  primaryMuscle!: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  secondaryMuscles?: string[];

  @ApiProperty({ example: 'DUMBBELLS' })
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  equipment!: string;

  @ApiProperty({ enum: ['PUSH', 'PULL', 'LEGS', 'CORE', 'CARDIO'] })
  @IsIn(['PUSH', 'PULL', 'LEGS', 'CORE', 'CARDIO'])
  movementPattern!: 'PUSH' | 'PULL' | 'LEGS' | 'CORE' | 'CARDIO';

  @ApiPropertyOptional({ enum: TrainingEnvironment, isArray: true })
  @IsOptional()
  @IsArray()
  @IsEnum(TrainingEnvironment, { each: true })
  environment?: TrainingEnvironment[];

  @ApiPropertyOptional({ enum: ExperienceLevel })
  @IsOptional()
  @IsEnum(ExperienceLevel)
  difficulty?: ExperienceLevel;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isCompound?: boolean;
}

export class AdminUpdateExerciseDto {
  @ApiPropertyOptional()
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isVerified?: boolean;

  @ApiPropertyOptional({ description: 'Promote custom exercise to verified global catalog' })
  @IsOptional()
  @IsBoolean()
  promoteToGlobal?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(60)
  primaryMuscle?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(60)
  equipment?: string;
}

export class AdminAiUsageQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 90, default: 30 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(90)
  days?: number;
}

export class AdminAuditLogsQueryDto extends AdminPaginationQueryDto {
  @ApiPropertyOptional({ maxLength: 60 })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(60)
  action?: string;

  @ApiPropertyOptional({ maxLength: 40 })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(40)
  targetType?: string;
}
