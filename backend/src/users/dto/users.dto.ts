import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEnum,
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
  ValidateNested,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ActivityLevel,
  AiCoachTone,
  BiologicalSex,
  BodyFatEstimationMethod,
  ExperienceLevel,
  LengthUnit,
  ThemePreference,
  TrainingEnvironment,
  TransformationGoalType,
  WeightUnit,
} from '@prisma/client';

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

const trimStringArray = ({ value }: { value: unknown }) =>
  Array.isArray(value)
    ? value.map((item) => (typeof item === 'string' ? item.trim() : item))
    : value;

export class BodyMeasurementInputDto {
  @ApiPropertyOptional({ example: 84 })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(40)
  @Max(200)
  waistCm?: number | null;

  @ApiPropertyOptional({ example: 100 })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(50)
  @Max(200)
  chestCm?: number | null;

  @ApiPropertyOptional({ example: 115 })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(60)
  @Max(200)
  shouldersCm?: number | null;

  @ApiPropertyOptional({ example: 35 })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(15)
  @Max(80)
  armsCm?: number | null;

  @ApiPropertyOptional({ example: 58 })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(25)
  @Max(120)
  thighsCm?: number | null;

  @ApiPropertyOptional({ example: 96 })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(50)
  @Max(200)
  hipsCm?: number | null;

  @ApiPropertyOptional({ example: 38 })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(25)
  @Max(70)
  neckCm?: number | null;

  @ApiPropertyOptional({ example: 18.5 })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(3.0)
  @Max(65.0)
  estimatedBodyFatPct?: number | null;

  @ApiPropertyOptional({ enum: BodyFatEstimationMethod })
  @IsOptional()
  @IsEnum(BodyFatEstimationMethod)
  estimationMethod?: BodyFatEstimationMethod | null;

  @ApiPropertyOptional({ example: 3.5 })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(1.0)
  @Max(15.0)
  uncertaintyPct?: number | null;
}

export class CompleteOnboardingDto {
  @ApiPropertyOptional({ example: 'Alex Rivera' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name?: string;

  @ApiProperty({ example: 28, minimum: 13, maximum: 100 })
  @IsInt()
  @Min(13)
  @Max(100)
  age!: number;

  @ApiPropertyOptional({ enum: BiologicalSex, nullable: true })
  @IsOptional()
  @IsEnum(BiologicalSex)
  sex?: BiologicalSex | null;

  @ApiProperty({ example: 175, minimum: 100, maximum: 250 })
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(100)
  @Max(250)
  heightCm!: number;

  @ApiProperty({ example: 82, minimum: 30, maximum: 300 })
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(30)
  @Max(300)
  currentWeightKg!: number;

  @ApiProperty({ example: 75, minimum: 30, maximum: 300 })
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(30)
  @Max(300)
  targetWeightKg!: number;

  @ApiProperty({ enum: ActivityLevel })
  @IsEnum(ActivityLevel)
  activityLevel!: ActivityLevel;

  @ApiProperty({ enum: ExperienceLevel })
  @IsEnum(ExperienceLevel)
  experienceLevel!: ExperienceLevel;

  @ApiProperty({ enum: TrainingEnvironment })
  @IsEnum(TrainingEnvironment)
  trainingEnvironment!: TrainingEnvironment;

  @ApiPropertyOptional({ type: [String], example: ['DUMBBELLS', 'BENCH'] })
  @IsOptional()
  @Transform(trimStringArray)
  @IsArray()
  @ArrayMaxSize(25)
  @IsString({ each: true })
  @MinLength(1, { each: true })
  @MaxLength(50, { each: true })
  availableEquipment?: string[];

  @ApiPropertyOptional({ type: [String], example: ['HIGH_PROTEIN'] })
  @IsOptional()
  @Transform(trimStringArray)
  @IsArray()
  @ArrayMaxSize(15)
  @IsString({ each: true })
  @MinLength(1, { each: true })
  @MaxLength(50, { each: true })
  dietaryPreferences?: string[];

  @ApiPropertyOptional({ type: [String], example: ['PEANUTS'] })
  @IsOptional()
  @Transform(trimStringArray)
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MinLength(1, { each: true })
  @MaxLength(40, { each: true })
  allergies?: string[];

  @ApiPropertyOptional({ example: 'PAN_INDIAN', nullable: true })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(40)
  regionalCuisine?: string | null;

  @ApiPropertyOptional({ example: 7.5, minimum: 4, maximum: 12 })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(4)
  @Max(12)
  sleepTargetHours?: number | null;

  @ApiPropertyOptional({ example: '06:30' })
  @IsOptional()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, {
    message: 'wakeTime must be in HH:mm 24-hour format',
  })
  wakeTime?: string | null;

  @ApiPropertyOptional({ example: '22:30' })
  @IsOptional()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, {
    message: 'bedTime must be in HH:mm 24-hour format',
  })
  bedTime?: string | null;

  @ApiPropertyOptional({ enum: WeightUnit })
  @IsOptional()
  @IsEnum(WeightUnit)
  weightUnit?: WeightUnit;

  @ApiPropertyOptional({ enum: LengthUnit })
  @IsOptional()
  @IsEnum(LengthUnit)
  lengthUnit?: LengthUnit;

  @ApiPropertyOptional({ enum: ThemePreference })
  @IsOptional()
  @IsEnum(ThemePreference)
  themePreference?: ThemePreference;

  @ApiPropertyOptional({ enum: AiCoachTone })
  @IsOptional()
  @IsEnum(AiCoachTone)
  aiCoachTone?: AiCoachTone;

  @ApiPropertyOptional({ type: BodyMeasurementInputDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => BodyMeasurementInputDto)
  bodyMeasurements?: BodyMeasurementInputDto;

  @ApiPropertyOptional({ example: 84 })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(40)
  @Max(200)
  waistCm?: number | null;

  @ApiPropertyOptional({ example: 100 })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(50)
  @Max(200)
  chestCm?: number | null;

  @ApiPropertyOptional({ example: 115 })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(60)
  @Max(200)
  shouldersCm?: number | null;

  @ApiPropertyOptional({ example: 35 })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(15)
  @Max(80)
  armsCm?: number | null;

  @ApiPropertyOptional({ example: 58 })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(25)
  @Max(120)
  thighsCm?: number | null;

  @ApiPropertyOptional({ example: 96 })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(50)
  @Max(200)
  hipsCm?: number | null;

  @ApiPropertyOptional({ example: 38 })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(25)
  @Max(70)
  neckCm?: number | null;

  @ApiPropertyOptional({ example: 18.5 })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(3.0)
  @Max(65.0)
  estimatedBodyFatPct?: number | null;

  @ApiPropertyOptional({ enum: BodyFatEstimationMethod })
  @IsOptional()
  @IsEnum(BodyFatEstimationMethod)
  estimationMethod?: BodyFatEstimationMethod | null;

  @ApiPropertyOptional({ example: 3.5 })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(1.0)
  @Max(15.0)
  uncertaintyPct?: number | null;

  @ApiProperty({ enum: TransformationGoalType })
  @IsEnum(TransformationGoalType)
  goalType!: TransformationGoalType;

  @ApiPropertyOptional({ example: -0.5, minimum: -1.0, maximum: 0.5 })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(-1.0)
  @Max(0.5)
  targetRateKgPerWeek?: number;
}

export class UpdateProfileDto {
  @ApiPropertyOptional({ example: 'Alex Rivera' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name?: string;

  @ApiPropertyOptional({ example: 29, minimum: 13, maximum: 100 })
  @IsOptional()
  @IsInt()
  @Min(13)
  @Max(100)
  age?: number;

  @ApiPropertyOptional({ enum: BiologicalSex, nullable: true })
  @IsOptional()
  @IsEnum(BiologicalSex)
  sex?: BiologicalSex | null;

  @ApiPropertyOptional({ example: 175, minimum: 100, maximum: 250 })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(100)
  @Max(250)
  heightCm?: number;

  @ApiPropertyOptional({ example: 80, minimum: 30, maximum: 300 })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(30)
  @Max(300)
  currentWeightKg?: number;

  @ApiPropertyOptional({ example: 75, minimum: 30, maximum: 300 })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(30)
  @Max(300)
  targetWeightKg?: number;

  @ApiPropertyOptional({ enum: ActivityLevel })
  @IsOptional()
  @IsEnum(ActivityLevel)
  activityLevel?: ActivityLevel;

  @ApiPropertyOptional({ enum: ExperienceLevel })
  @IsOptional()
  @IsEnum(ExperienceLevel)
  experienceLevel?: ExperienceLevel;

  @ApiPropertyOptional({ enum: TrainingEnvironment })
  @IsOptional()
  @IsEnum(TrainingEnvironment)
  trainingEnvironment?: TrainingEnvironment;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @Transform(trimStringArray)
  @IsArray()
  @ArrayMaxSize(25)
  @IsString({ each: true })
  @MinLength(1, { each: true })
  @MaxLength(50, { each: true })
  availableEquipment?: string[];

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @Transform(trimStringArray)
  @IsArray()
  @ArrayMaxSize(15)
  @IsString({ each: true })
  @MinLength(1, { each: true })
  @MaxLength(50, { each: true })
  dietaryPreferences?: string[];

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @Transform(trimStringArray)
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MinLength(1, { each: true })
  @MaxLength(40, { each: true })
  allergies?: string[];

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(40)
  regionalCuisine?: string | null;

  @ApiPropertyOptional({ minimum: 4, maximum: 12 })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(4)
  @Max(12)
  sleepTargetHours?: number | null;

  @ApiPropertyOptional({ example: '06:30' })
  @IsOptional()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, {
    message: 'wakeTime must be in HH:mm 24-hour format',
  })
  wakeTime?: string | null;

  @ApiPropertyOptional({ example: '22:30' })
  @IsOptional()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, {
    message: 'bedTime must be in HH:mm 24-hour format',
  })
  bedTime?: string | null;

  @ApiPropertyOptional({ enum: WeightUnit })
  @IsOptional()
  @IsEnum(WeightUnit)
  weightUnit?: WeightUnit;

  @ApiPropertyOptional({ enum: LengthUnit })
  @IsOptional()
  @IsEnum(LengthUnit)
  lengthUnit?: LengthUnit;

  @ApiPropertyOptional({ enum: ThemePreference })
  @IsOptional()
  @IsEnum(ThemePreference)
  themePreference?: ThemePreference;

  @ApiPropertyOptional({ enum: AiCoachTone })
  @IsOptional()
  @IsEnum(AiCoachTone)
  aiCoachTone?: AiCoachTone;

  @ApiPropertyOptional({ type: BodyMeasurementInputDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => BodyMeasurementInputDto)
  bodyMeasurements?: BodyMeasurementInputDto;

  @ApiPropertyOptional({
    description: 'When true, recalculates active TransformationGoal and NutritionGoal from updated profile',
  })
  @IsOptional()
  @IsBoolean()
  recalculateFromProfile?: boolean;
}

export class UpdateGoalsDto {
  @ApiPropertyOptional({ enum: TransformationGoalType })
  @IsOptional()
  @IsEnum(TransformationGoalType)
  goalType?: TransformationGoalType;

  @ApiPropertyOptional({ example: -0.5, minimum: -1.0, maximum: 0.5 })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(-1.0)
  @Max(0.5)
  targetRateKgPerWeek?: number;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  recalculateFromProfile?: boolean;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  recalculate?: boolean;

  @ApiPropertyOptional({ example: 2100 })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(800)
  @Max(10000)
  targetCalories?: number;

  @ApiPropertyOptional({ example: 160 })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(600)
  targetProteinG?: number;

  @ApiPropertyOptional({ example: 210 })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(1500)
  targetCarbsG?: number;

  @ApiPropertyOptional({ example: 65 })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(400)
  targetFatG?: number;

  @ApiPropertyOptional({ example: 3000 })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(500)
  @Max(10000)
  targetWaterMl?: number;
}

export class DeleteMyAccountDto {
  @ApiPropertyOptional({
    description: 'Current account password for password-protected accounts',
    minLength: 1,
    maxLength: 128,
  })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  currentPassword?: string;

  @ApiPropertyOptional({
    description: "Required confirmation phrase ('DELETE') for passwordless Google accounts",
    maxLength: 32,
  })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  confirmText?: string;
}
