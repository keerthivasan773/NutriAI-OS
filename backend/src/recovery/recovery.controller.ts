import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiHeader,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { IdempotencyService } from '../common/services/idempotency.service';
import {
  RecoveryQueryDto,
  ReportInjuryDto,
  UpsertRecoveryLogDto,
} from './dto/recovery.dto';
import { RecoveryService } from './recovery.service';

@ApiTags('Recovery')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('api/v1/recovery')
export class RecoveryController {
  constructor(
    private readonly recoveryService: RecoveryService,
    private readonly idempotencyService: IdempotencyService,
  ) {}

  @ApiOperation({ summary: 'Get daily recovery log or range history' })
  @Get('logs')
  getLogs(
    @CurrentUser('id') userId: string,
    @Query() query: RecoveryQueryDto,
  ) {
    return this.recoveryService.getRecoveryLogs(
      userId,
      query.range ?? '7d',
      query.date,
    );
  }

  @ApiOperation({ summary: 'Get daily sleep, soreness & readiness check-in' })
  @Get('daily')
  getDaily(
    @CurrentUser('id') userId: string,
    @Query() query: RecoveryQueryDto,
  ) {
    return this.recoveryService.getDailyRecovery(userId, query.date);
  }

  @ApiOperation({ summary: 'Log or update daily sleep, soreness & readiness' })
  @ApiHeader({ name: 'x-idempotency-key', required: false })
  @Post('logs')
  createOrUpsertLog(
    @CurrentUser('id') userId: string,
    @Body() dto: UpsertRecoveryLogDto,
    @Headers('x-idempotency-key') idempotencyKey?: string,
  ) {
    return this.idempotencyService.processIdempotentOperation(
      userId,
      idempotencyKey,
      `UPSERT_RECOVERY_${dto.date}`,
      dto,
      () => this.recoveryService.upsertRecoveryLog(userId, dto),
    );
  }

  @ApiOperation({ summary: 'Upsert daily recovery log' })
  @ApiHeader({ name: 'x-idempotency-key', required: false })
  @Put('daily')
  upsertDaily(
    @CurrentUser('id') userId: string,
    @Body() dto: UpsertRecoveryLogDto,
    @Headers('x-idempotency-key') idempotencyKey?: string,
  ) {
    return this.idempotencyService.processIdempotentOperation(
      userId,
      idempotencyKey,
      `UPSERT_RECOVERY_${dto.date}`,
      dto,
      () => this.recoveryService.upsertRecoveryLog(userId, dto),
    );
  }

  @ApiOperation({ summary: 'Report acute pain or injury with non-clinical movement guidance' })
  @ApiHeader({ name: 'x-idempotency-key', required: false })
  @Post('injury-report')
  reportInjury(
    @CurrentUser('id') userId: string,
    @Body() dto: ReportInjuryDto,
    @Headers('x-idempotency-key') idempotencyKey?: string,
  ) {
    return this.idempotencyService.processIdempotentOperation(
      userId,
      idempotencyKey,
      `REPORT_INJURY_${dto.date ?? 'today'}`,
      dto,
      () => this.recoveryService.reportInjury(userId, dto),
    );
  }

  @ApiOperation({ summary: 'Delete an owned recovery log' })
  @Delete('logs/:id')
  deleteLog(
    @CurrentUser('id') userId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.recoveryService.deleteRecoveryLog(userId, id);
  }
}
