import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Matches, Max, Min } from 'class-validator';

export class WeeklyReportsListQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 20, default: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20)
  limit?: number;
}

export class GenerateWeeklyReportDto {
  @ApiPropertyOptional({ example: '2026-11-30', description: 'Monday UTC YYYY-MM-DD (defaults to trailing 7 days starting 6 days ago)' })
  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'weekStartDate must be in YYYY-MM-DD format',
  })
  weekStartDate?: string;
}
