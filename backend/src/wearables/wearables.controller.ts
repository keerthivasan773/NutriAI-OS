import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  ParseEnumPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiHeader,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { WearableProvider } from '@prisma/client';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { UserThrottlerGuard } from '../common/guards/user-throttler.guard';
import { IdempotencyService } from '../common/services/idempotency.service';
import {
  ConfigureWearableConnectionDto,
  ConnectGoogleFitDto,
  ImportWearableDataDto,
  SyncGoogleFitDto,
} from './dto/wearables.dto';
import { WearablesService } from './wearables.service';

@ApiTags('Wearables')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, UserThrottlerGuard)
@Controller('api/v1/wearables')
export class WearablesController {
  constructor(
    private readonly wearablesService: WearablesService,
    private readonly idempotencyService: IdempotencyService,
  ) {}

  @Get('connections')
  @ApiOperation({ summary: 'List user wearable connections, PWA capabilities, and recent sync logs' })
  listConnections(@CurrentUser('id') userId: string) {
    return this.wearablesService.listConnections(userId);
  }

  @Post('connections')
  @ApiOperation({ summary: 'Connect, pause, or label a wearable sync connector' })
  configureConnection(
    @CurrentUser('id') userId: string,
    @Body() dto: ConfigureWearableConnectionDto,
  ) {
    return this.wearablesService.configureConnection(userId, dto);
  }

  @Delete('connections/:provider')
  @ApiOperation({ summary: 'Disconnect a wearable connector while preserving historical synced data' })
  deleteConnection(
    @CurrentUser('id') userId: string,
    @Param('provider', new ParseEnumPipe(WearableProvider))
    provider: WearableProvider,
  ) {
    return this.wearablesService.deleteConnection(userId, provider);
  }

  @Post('import')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @HttpCode(HttpStatus.OK)
  @ApiHeader({ name: 'x-idempotency-key', required: false })
  @ApiOperation({ summary: 'Import normalized wearable JSON or CSV activity, cardio, and weigh-in records' })
  @ApiResponse({ status: 200, description: 'Batch import summary returned' })
  async importWearableData(
    @CurrentUser('id') userId: string,
    @Body() dto: ImportWearableDataDto,
    @Headers('x-idempotency-key') idempotencyKey?: string,
  ) {
    return this.idempotencyService.processIdempotentOperation(
      userId,
      idempotencyKey,
      `wearables:import:${dto.provider}`,
      dto,
      () => this.wearablesService.importData(userId, dto),
    );
  }

  @Get('google-fit/status')
  @ApiOperation({ summary: 'Get Google Fit OAuth configuration and connection status (redacted)' })
  getGoogleFitStatus(@CurrentUser('id') userId: string) {
    return this.wearablesService.getGoogleFitStatus(userId);
  }

  @Post('google-fit/connect')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Store encrypted Google Fit OAuth tokens for fitness.activity.read step sync' })
  connectGoogleFit(
    @CurrentUser('id') userId: string,
    @Body() dto: ConnectGoogleFitDto,
  ) {
    return this.wearablesService.connectGoogleFit(userId, dto);
  }

  @Post('google-fit/sync')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @HttpCode(HttpStatus.OK)
  @ApiHeader({ name: 'x-idempotency-key', required: false })
  @ApiOperation({ summary: 'Sync daily step counts from Google Fit REST API into DailyActivityLog' })
  async syncGoogleFitSteps(
    @CurrentUser('id') userId: string,
    @Body() dto: SyncGoogleFitDto,
    @Headers('x-idempotency-key') idempotencyKey?: string,
  ) {
    return this.idempotencyService.processIdempotentOperation(
      userId,
      idempotencyKey,
      'wearables:google-fit:sync',
      dto,
      () => this.wearablesService.syncGoogleFitSteps(userId, dto),
    );
  }
}
