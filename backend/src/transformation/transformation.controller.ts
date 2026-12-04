import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { UserThrottlerGuard } from '../common/guards/user-throttler.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { IdempotencyService } from '../common/services/idempotency.service';
import { TransformationService } from './transformation.service';
import {
  ApplyTransformationAdjustmentDto,
  DismissTransformationAssessmentDto,
  EvaluateTransformationDto,
  TransformationTimelineQueryDto,
} from './dto/transformation.dto';

@ApiTags('Transformation')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, UserThrottlerGuard)
@Controller('api/v1/transformation')
export class TransformationController {
  constructor(
    private readonly transformationService: TransformationService,
    private readonly idempotencyService: IdempotencyService,
  ) {}

  @ApiOperation({ summary: 'Get active transformation goal, live sufficiency status, and latest assessment' })
  @Get('summary')
  getSummary(@CurrentUser('id') userId: string) {
    return this.transformationService.getSummary(userId);
  }

  @ApiOperation({ summary: 'Evaluate longitudinal logs and propose bounded transformation adjustment' })
  @ApiHeader({ name: 'x-idempotency-key', required: false })
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('evaluate')
  evaluate(
    @CurrentUser('id') userId: string,
    @Body() dto: EvaluateTransformationDto,
    @Headers('x-idempotency-key') idempotencyKey?: string,
  ) {
    return this.idempotencyService.processIdempotentOperation(
      userId,
      idempotencyKey,
      'TRANSFORMATION_EVALUATE',
      dto,
      () => this.transformationService.evaluate(userId, dto),
    );
  }

  @ApiOperation({ summary: 'Explicitly confirm and apply a pending transformation adjustment' })
  @ApiHeader({ name: 'x-idempotency-key', required: false })
  @HttpCode(HttpStatus.OK)
  @Post('apply-adjustment')
  applyAdjustment(
    @CurrentUser('id') userId: string,
    @Body() dto: ApplyTransformationAdjustmentDto,
    @Headers('x-idempotency-key') idempotencyKey?: string,
  ) {
    return this.idempotencyService.processIdempotentOperation(
      userId,
      idempotencyKey,
      `TRANSFORMATION_APPLY_${dto.assessmentId}`,
      dto,
      () => this.transformationService.applyAdjustment(userId, dto.assessmentId),
    );
  }

  @ApiOperation({ summary: 'Dismiss a pending transformation adjustment without changing goals' })
  @HttpCode(HttpStatus.OK)
  @Post('dismiss')
  dismiss(
    @CurrentUser('id') userId: string,
    @Body() dto: DismissTransformationAssessmentDto,
  ) {
    return this.transformationService.dismissAssessment(userId, dto.assessmentId);
  }

  @ApiOperation({ summary: 'List historical transformation evaluations' })
  @Get('timeline')
  getTimeline(
    @CurrentUser('id') userId: string,
    @Query() query: TransformationTimelineQueryDto,
  ) {
    return this.transformationService.getTimeline(userId, query.limit ?? 20);
  }
}
