import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { UserThrottlerGuard } from '../common/guards/user-throttler.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { IdempotencyService } from '../common/services/idempotency.service';
import { ReportsService } from './reports.service';
import {
  GenerateWeeklyReportDto,
  WeeklyReportsListQueryDto,
} from './dto/reports.dto';

@ApiTags('Reports')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, UserThrottlerGuard)
@Controller('api/v1/reports')
export class ReportsController {
  constructor(
    private readonly reportsService: ReportsService,
    private readonly idempotencyService: IdempotencyService,
  ) {}

  @ApiOperation({ summary: 'List weekly coaching reports' })
  @Get('weekly')
  listWeekly(
    @CurrentUser('id') userId: string,
    @Query() query: WeeklyReportsListQueryDto,
  ) {
    return this.reportsService.listWeeklyReports(userId, query.limit ?? 10);
  }

  @ApiOperation({ summary: 'Get full structured weekly coaching report for in-app viewing' })
  @Get('weekly/:id')
  getWeeklyDetail(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.reportsService.getWeeklyReportDetail(userId, id);
  }

  @ApiOperation({ summary: 'Generate or refresh a weekly coaching report snapshot' })
  @ApiHeader({ name: 'x-idempotency-key', required: false })
  @Throttle({ default: { limit: 8, ttl: 60000 } })
  @Post('weekly/generate')
  generateWeekly(
    @CurrentUser('id') userId: string,
    @Body() dto: GenerateWeeklyReportDto,
    @Headers('x-idempotency-key') idempotencyKey?: string,
  ) {
    return this.idempotencyService.processIdempotentOperation(
      userId,
      idempotencyKey,
      `WEEKLY_REPORT_${dto.weekStartDate ?? 'CURRENT'}`,
      dto,
      () => this.reportsService.generateWeeklyReport(userId, dto.weekStartDate),
    );
  }

  @ApiOperation({ summary: 'Download sanitized binary PDF for a weekly coaching report' })
  @Get('weekly/:id/pdf')
  async downloadWeeklyPdf(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Res() res: Response,
  ) {
    const { buffer, filename } = await this.reportsService.renderReportPdfBuffer(
      userId,
      id,
    );

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Cache-Control', 'no-store, private');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'");
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    res.send(buffer);
  }
}
