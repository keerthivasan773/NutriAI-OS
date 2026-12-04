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
import { ActivityService } from './activity.service';
import {
  ActivityDateQueryDto,
  ActivitySummaryQueryDto,
  CardioHistoryQueryDto,
  LogCardioSessionDto,
  UpsertDailyActivityDto,
} from './dto/activity.dto';

@ApiTags('Activity')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('api/v1/activity')
export class ActivityController {
  constructor(
    private readonly activityService: ActivityService,
    private readonly idempotencyService: IdempotencyService,
  ) {}

  @ApiOperation({ summary: 'Get daily steps, cardio sessions & deduplicated active burn' })
  @Get('daily')
  getDaily(
    @CurrentUser('id') userId: string,
    @Query() query: ActivityDateQueryDto,
  ) {
    return this.activityService.getDailyActivity(userId, query.date);
  }

  @ApiOperation({ summary: 'Upsert daily step and lifestyle activity log' })
  @ApiHeader({ name: 'x-idempotency-key', required: false })
  @Put('daily')
  upsertDaily(
    @CurrentUser('id') userId: string,
    @Body() dto: UpsertDailyActivityDto,
    @Headers('x-idempotency-key') idempotencyKey?: string,
  ) {
    return this.idempotencyService.processIdempotentOperation(
      userId,
      idempotencyKey,
      `UPSERT_ACTIVITY_${dto.date}`,
      dto,
      () => this.activityService.upsertDailyActivity(userId, dto),
    );
  }

  @ApiOperation({ summary: 'Get 7d/30d activity summary & averages' })
  @Get('summary')
  getSummary(
    @CurrentUser('id') userId: string,
    @Query() query: ActivitySummaryQueryDto,
  ) {
    return this.activityService.getActivitySummary(
      userId,
      query.range ?? '7d',
      query.endDate,
    );
  }

  @ApiOperation({ summary: 'Get cardio session history' })
  @Get('cardio')
  getCardioHistory(
    @CurrentUser('id') userId: string,
    @Query() query: CardioHistoryQueryDto,
  ) {
    return this.activityService.getCardioHistory(userId, query);
  }

  @ApiOperation({ summary: 'Log a discrete cardio session with overlap & hash deduplication' })
  @ApiHeader({ name: 'x-idempotency-key', required: false })
  @Post('cardio')
  logCardio(
    @CurrentUser('id') userId: string,
    @Body() dto: LogCardioSessionDto,
    @Headers('x-idempotency-key') idempotencyKey?: string,
  ) {
    return this.idempotencyService.processIdempotentOperation(
      userId,
      idempotencyKey,
      'LOG_CARDIO_SESSION',
      dto,
      () => this.activityService.logCardioSession(userId, dto),
    );
  }

  @ApiOperation({ summary: 'Delete an owned cardio session' })
  @Delete('cardio/:sessionId')
  deleteCardio(
    @CurrentUser('id') userId: string,
    @Param('sessionId', new ParseUUIDPipe()) sessionId: string,
  ) {
    return this.activityService.deleteCardioSession(userId, sessionId);
  }
}
