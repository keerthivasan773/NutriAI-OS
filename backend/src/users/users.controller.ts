import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  Put,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import {
  ApiBearerAuth,
  ApiHeader,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { IdempotencyService } from '../common/services/idempotency.service';
import { UsersService } from './users.service';
import {
  CompleteOnboardingDto,
  DeleteMyAccountDto,
  UpdateGoalsDto,
  UpdateProfileDto,
} from './dto/users.dto';

@ApiTags('Users')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('api/v1/users')
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly idempotencyService: IdempotencyService,
  ) {}

  @Get('me/profile')
  @ApiOperation({ summary: 'Get authenticated user profile, latest body measurement, and active goal' })
  @ApiResponse({ status: 200, description: 'User profile returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getProfile(@CurrentUser('id') userId: string) {
    return this.usersService.getProfile(userId);
  }

  @Put('me/profile')
  @ApiOperation({ summary: 'Update authenticated user profile, units, theme, or preferences' })
  @ApiResponse({ status: 200, description: 'User profile updated' })
  @ApiResponse({ status: 400, description: 'Validation error or disallowed field' })
  updateProfile(@CurrentUser('id') userId: string, @Body() dto: UpdateProfileDto) {
    return this.usersService.updateProfile(userId, dto);
  }

  @Post('me/onboarding')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Complete smart onboarding and initialize metabolic and nutrition targets' })
  @ApiHeader({ name: 'x-idempotency-key', required: false })
  @ApiResponse({ status: 201, description: 'Onboarding completed atomically' })
  @ApiResponse({ status: 400, description: 'Invalid biometrics or measurement input' })
  @ApiResponse({ status: 409, description: 'Idempotency key conflict' })
  completeOnboarding(
    @CurrentUser('id') userId: string,
    @Body() dto: CompleteOnboardingDto,
    @Headers('x-idempotency-key') idempotencyKey?: string,
  ) {
    return this.idempotencyService.processIdempotentOperation(
      userId,
      idempotencyKey,
      'COMPLETE_ONBOARDING',
      dto,
      () => this.usersService.completeOnboarding(userId, dto),
    );
  }

  @Get('me/goals')
  @ApiOperation({ summary: 'Get active transformation goal, synced nutrition goal, and metabolic summary' })
  @ApiResponse({ status: 200, description: 'Goals returned' })
  getGoals(@CurrentUser('id') userId: string) {
    return this.usersService.getGoals(userId);
  }

  @Put('me/goals')
  @ApiOperation({ summary: 'Update or recalculate transformation and nutrition goals' })
  @ApiResponse({ status: 200, description: 'Goals updated and synced' })
  @ApiResponse({ status: 400, description: 'Caloric safety floor violation or invalid goal parameters' })
  updateGoals(@CurrentUser('id') userId: string, @Body() dto: UpdateGoalsDto) {
    return this.usersService.updateGoals(userId, dto);
  }

  @Get('me/export')
  @ApiOperation({ summary: 'Export authenticated user data as sanitized portable JSON archive' })
  @ApiResponse({ status: 200, description: 'Sanitized user JSON export returned' })
  async exportMyData(
    @CurrentUser('id') userId: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const today = new Date().toISOString().slice(0, 10);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="nutriai-export-${today}.json"`,
    );
    return this.usersService.exportMyData(userId);
  }

  @Delete('me')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Password-confirmed soft account deletion revoking tokens & subscriptions' })
  @ApiResponse({ status: 200, description: 'Account soft-deleted and credentials revoked' })
  @ApiResponse({ status: 401, description: 'Invalid password or unauthorized' })
  deleteMyAccount(
    @CurrentUser('id') userId: string,
    @Body() dto: DeleteMyAccountDto,
  ) {
    return this.usersService.deleteMyAccount(userId, dto);
  }
}
