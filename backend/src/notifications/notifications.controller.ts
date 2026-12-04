import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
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
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { UserThrottlerGuard } from '../common/guards/user-throttler.guard';
import { IdempotencyService } from '../common/services/idempotency.service';
import {
  RegisterPushSubscriptionDto,
  TestDispatchDto,
  UpdateNotificationPreferenceDto,
} from './dto/notifications.dto';
import { NotificationsService } from './notifications.service';

@ApiTags('Notifications')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, UserThrottlerGuard)
@Controller('api/v1/notifications')
export class NotificationsController {
  constructor(
    private readonly notificationsService: NotificationsService,
    private readonly idempotencyService: IdempotencyService,
  ) {}

  @Get('vapid-public-key')
  @ApiOperation({ summary: 'Return server Web Push VAPID configuration & public key' })
  getVapidPublicKey() {
    return this.notificationsService.getVapidConfig();
  }

  @Get('preferences')
  @ApiOperation({ summary: 'Get authenticated user notification preferences & quiet hours' })
  getPreferences(@CurrentUser('id') userId: string) {
    return this.notificationsService.getPreferences(userId);
  }

  @Put('preferences')
  @ApiOperation({ summary: 'Update authenticated user notification preferences & quiet hours' })
  updatePreferences(
    @CurrentUser('id') userId: string,
    @Body() dto: UpdateNotificationPreferenceDto,
  ) {
    return this.notificationsService.updatePreferences(userId, dto);
  }

  @Get('subscriptions')
  @ApiOperation({ summary: 'List active Web Push subscriptions with redacted keys' })
  listSubscriptions(@CurrentUser('id') userId: string) {
    return this.notificationsService.listSubscriptions(userId);
  }

  @Post('subscriptions')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @ApiOperation({ summary: 'Register or refresh a browser Web Push subscription' })
  @ApiHeader({ name: 'x-idempotency-key', required: false })
  @ApiResponse({ status: 201, description: 'Subscription registered cleanly' })
  async registerSubscription(
    @CurrentUser('id') userId: string,
    @Body() dto: RegisterPushSubscriptionDto,
    @Headers('x-idempotency-key') idempotencyKey?: string,
  ) {
    return this.idempotencyService.processIdempotentOperation(
      userId,
      idempotencyKey,
      'notifications:register-subscription',
      dto,
      () => this.notificationsService.registerSubscription(userId, dto),
    );
  }

  @Delete('subscriptions/:id')
  @ApiOperation({ summary: 'Remove an owned Web Push subscription' })
  removeSubscription(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.notificationsService.removeSubscription(userId, id);
  }

  @Post('test-dispatch')
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Dispatch a safe privacy-preserving test notification or evaluate quiet hours' })
  testDispatch(
    @CurrentUser('id') userId: string,
    @Body() dto: TestDispatchDto,
  ) {
    return this.notificationsService.sendTestDispatch(userId, dto);
  }
}
