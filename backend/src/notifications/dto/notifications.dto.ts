import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { NotificationChannel, SleepAlarmTone } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

const HHMM_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;
const BASE64URL_REGEX = /^[A-Za-z0-9\-_]+={0,2}$/;

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class UpdateNotificationPreferenceDto {
  @ApiPropertyOptional({ enum: NotificationChannel })
  @IsOptional()
  @IsEnum(NotificationChannel)
  channel?: NotificationChannel;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  mealReminders?: boolean;

  @ApiPropertyOptional({ example: '08:30' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @Matches(HHMM_REGEX, { message: 'breakfastTime must be HH:mm (24h)' })
  breakfastTime?: string;

  @ApiPropertyOptional({ example: '13:00' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @Matches(HHMM_REGEX, { message: 'lunchTime must be HH:mm (24h)' })
  lunchTime?: string;

  @ApiPropertyOptional({ example: '20:00' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @Matches(HHMM_REGEX, { message: 'dinnerTime must be HH:mm (24h)' })
  dinnerTime?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  hydrationReminders?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  workoutReminders?: boolean;

  @ApiPropertyOptional({ example: '18:00' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @Matches(HHMM_REGEX, { message: 'workoutReminderTime must be HH:mm (24h)' })
  workoutReminderTime?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  weeklyReportAlert?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  quietHoursEnabled?: boolean;

  @ApiPropertyOptional({ example: '22:30' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @Matches(HHMM_REGEX, { message: 'quietHoursStart must be HH:mm (24h)' })
  quietHoursStart?: string;

  @ApiPropertyOptional({ example: '07:00' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @Matches(HHMM_REGEX, { message: 'quietHoursEnd must be HH:mm (24h)' })
  quietHoursEnd?: string;

  @ApiPropertyOptional({ example: 'Asia/Kolkata' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MinLength(2)
  @MaxLength(64)
  timezone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  sleepReminderEnabled?: boolean;

  @ApiPropertyOptional({ example: '22:30' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @Matches(HHMM_REGEX, { message: 'sleepBedtime must be HH:mm (24h)' })
  sleepBedtime?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  wakeAlarmEnabled?: boolean;

  @ApiPropertyOptional({ example: '06:30' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @Matches(HHMM_REGEX, { message: 'wakeAlarmTime must be HH:mm (24h)' })
  wakeAlarmTime?: string;

  @ApiPropertyOptional({ enum: SleepAlarmTone })
  @IsOptional()
  @IsEnum(SleepAlarmTone)
  sleepAlarmTone?: SleepAlarmTone;

  @ApiPropertyOptional({ example: 10, minimum: 5, maximum: 60 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(5)
  @Max(60)
  snoozeMinutes?: number;
}

export class PushSubscriptionKeysDto {
  @ApiProperty({ maxLength: 256 })
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(256)
  @Matches(BASE64URL_REGEX, { message: 'p256dh must be valid base64url' })
  p256dh!: string;

  @ApiProperty({ maxLength: 128 })
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  @Matches(BASE64URL_REGEX, { message: 'auth must be valid base64url' })
  auth!: string;
}

export class RegisterPushSubscriptionDto {
  @ApiProperty({ example: 'https://fcm.googleapis.com/fcm/send/example-token' })
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(2048)
  endpoint!: string;

  @ApiProperty({ type: PushSubscriptionKeysDto })
  @ValidateNested()
  @Type(() => PushSubscriptionKeysDto)
  keys!: PushSubscriptionKeysDto;

  @ApiPropertyOptional({ example: 'Pixel 8 Chrome', maxLength: 80 })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(80)
  deviceLabel?: string;

  @ApiPropertyOptional({ maxLength: 255 })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(255)
  userAgent?: string;
}

export class TestDispatchDto {
  @ApiPropertyOptional({
    enum: ['TEST', 'MEAL_REMINDER', 'HYDRATION', 'WORKOUT', 'SLEEP_BEDTIME', 'WAKE_UP_ALARM'],
    default: 'TEST',
  })
  @IsOptional()
  @IsIn(['TEST', 'MEAL_REMINDER', 'HYDRATION', 'WORKOUT', 'SLEEP_BEDTIME', 'WAKE_UP_ALARM'])
  type?:
    | 'TEST'
    | 'MEAL_REMINDER'
    | 'HYDRATION'
    | 'WORKOUT'
    | 'SLEEP_BEDTIME'
    | 'WAKE_UP_ALARM';
}
