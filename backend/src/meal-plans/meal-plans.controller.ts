import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { UserThrottlerGuard } from '../common/guards/user-throttler.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { IdempotencyService } from '../common/services/idempotency.service';
import { MealPlansService } from './meal-plans.service';
import {
  GenerateMealPlanDto,
  SubstituteMealSlotDto,
  ToggleGroceryItemDto,
} from './dto/meal-plans.dto';

@ApiTags('Meal Plans')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, UserThrottlerGuard)
@Controller('api/v1/meal-plans')
export class MealPlansController {
  constructor(
    private readonly mealPlansService: MealPlansService,
    private readonly idempotencyService: IdempotencyService,
  ) {}

  @ApiOperation({ summary: 'Generate a 1-7 day allergen-safe meal plan and consolidated grocery list' })
  @ApiHeader({ name: 'x-idempotency-key', required: false })
  @Throttle({ default: { limit: 6, ttl: 60000 } })
  @Post('generate')
  generate(
    @CurrentUser('id') userId: string,
    @Body() dto: GenerateMealPlanDto,
    @Headers('x-idempotency-key') idempotencyKey?: string,
  ) {
    return this.idempotencyService.processIdempotentOperation(
      userId,
      idempotencyKey,
      'MEAL_PLAN_GENERATE',
      dto,
      () => this.mealPlansService.generatePlan(userId, dto),
    );
  }

  @ApiOperation({ summary: 'Get active weekly meal plan and grocery list summary' })
  @Get('current')
  getCurrent(@CurrentUser('id') userId: string) {
    return this.mealPlansService.getCurrentPlan(userId);
  }

  @ApiOperation({ summary: 'Substitute one meal slot with allergen-safe macro matching' })
  @ApiHeader({ name: 'x-idempotency-key', required: false })
  @Throttle({ default: { limit: 12, ttl: 60000 } })
  @HttpCode(HttpStatus.OK)
  @Post('slots/:slotId/substitute')
  substituteSlot(
    @CurrentUser('id') userId: string,
    @Param('slotId', ParseUUIDPipe) slotId: string,
    @Body() dto: SubstituteMealSlotDto,
    @Headers('x-idempotency-key') idempotencyKey?: string,
  ) {
    return this.idempotencyService.processIdempotentOperation(
      userId,
      idempotencyKey,
      `MEAL_PLAN_SUBSTITUTE_${slotId}`,
      dto,
      () => this.mealPlansService.substituteSlot(userId, slotId, dto),
    );
  }

  @ApiOperation({ summary: 'Get consolidated grocery list for a meal plan' })
  @Get(':id/groceries')
  getGroceries(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.mealPlansService.getGroceries(userId, id);
  }

  @ApiOperation({ summary: 'Toggle checked state for a grocery list item' })
  @Patch(':id/groceries/:itemId')
  toggleGroceryItem(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('itemId', ParseUUIDPipe) itemId: string,
    @Body() dto: ToggleGroceryItemDto,
  ) {
    return this.mealPlansService.toggleGroceryItem(userId, id, itemId, dto.isChecked);
  }
}
