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
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { NutritionService } from './nutrition.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import {
  AnalyticsQueryDto,
  CreateMealDto,
  CreateWaterLogDto,
  DateQueryDto,
  UpdateNutritionGoalsDto,
} from './dto/nutrition.dto';
import { IdempotencyService } from '../common/services/idempotency.service';

@ApiTags('Nutrition')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('api/v1/nutrition')
export class NutritionController {
  constructor(
    private readonly nutritionService: NutritionService,
    private readonly idempotencyService: IdempotencyService,
  ) {}

  @Get('daily')
  @ApiOperation({ summary: 'Get daily nutrition summary' })
  @ApiQuery({ name: 'date', required: true, example: '2026-08-12' })
  @ApiResponse({ status: 200, description: 'Daily nutrition data returned' })
  @ApiResponse({ status: 400, description: 'Missing or invalid date parameter' })
  async getDailyNutrition(
    @CurrentUser('id') userId: string,
    @Query() query: DateQueryDto,
  ) {
    return this.nutritionService.getDailyNutrition(userId, query.date);
  }

  @Get('meals')
  @ApiOperation({ summary: 'Get meals for a specific date' })
  @ApiQuery({ name: 'date', required: true, example: '2026-08-12' })
  @ApiResponse({ status: 200, description: 'List of meals returned' })
  @ApiResponse({ status: 400, description: 'Missing or invalid date parameter' })
  async getMeals(
    @CurrentUser('id') userId: string,
    @Query() query: DateQueryDto,
  ) {
    return this.nutritionService.getMeals(userId, query.date);
  }

  @Post('meals')
  @ApiOperation({ summary: 'Log a new meal' })
  @ApiHeader({ name: 'x-idempotency-key', required: false })
  @ApiResponse({ status: 201, description: 'Meal successfully logged' })
  @ApiResponse({
    status: 409,
    description: 'Idempotency key reused with different request payload',
  })
  async logMeal(
    @CurrentUser('id') userId: string,
    @Body() createMealDto: CreateMealDto,
    @Headers('x-idempotency-key') idempotencyKey?: string,
  ) {
    return this.idempotencyService.processIdempotentOperation(
      userId,
      idempotencyKey,
      'CREATE_MEAL',
      createMealDto,
      () => this.nutritionService.logMeal(userId, createMealDto),
    );
  }

  @Delete('meals/:mealId')
  @ApiOperation({ summary: 'Delete a logged meal and recalculate daily nutrition' })
  @ApiResponse({ status: 200, description: 'Meal deleted and daily totals updated' })
  @ApiResponse({ status: 404, description: 'Meal not found' })
  async deleteMeal(
    @CurrentUser('id') userId: string,
    @Param('mealId', ParseUUIDPipe) mealId: string,
  ) {
    return this.nutritionService.deleteMeal(userId, mealId);
  }

  @Get('water')
  @ApiOperation({ summary: 'Get water logs for a specific date' })
  @ApiQuery({ name: 'date', required: true, example: '2026-08-12' })
  @ApiResponse({ status: 200, description: 'List of water logs returned' })
  @ApiResponse({ status: 400, description: 'Missing or invalid date parameter' })
  async getWater(
    @CurrentUser('id') userId: string,
    @Query() query: DateQueryDto,
  ) {
    return this.nutritionService.getWater(userId, query.date);
  }

  @Post('water')
  @ApiOperation({ summary: 'Log water intake' })
  @ApiHeader({ name: 'x-idempotency-key', required: false })
  @ApiResponse({ status: 201, description: 'Water successfully logged' })
  @ApiResponse({
    status: 409,
    description: 'Idempotency key reused with different request payload',
  })
  async logWater(
    @CurrentUser('id') userId: string,
    @Body() createWaterLogDto: CreateWaterLogDto,
    @Headers('x-idempotency-key') idempotencyKey?: string,
  ) {
    return this.idempotencyService.processIdempotentOperation(
      userId,
      idempotencyKey,
      'CREATE_WATER',
      createWaterLogDto,
      () => this.nutritionService.logWater(userId, createWaterLogDto),
    );
  }

  @Get('analytics')
  @ApiOperation({ summary: 'Get 7d or 30d real nutrition analytics' })
  @ApiQuery({ name: 'range', required: false, enum: ['7d', '30d'] })
  @ApiQuery({ name: 'endDate', required: false, example: '2026-08-12' })
  @ApiResponse({ status: 200, description: 'Nutrition analytics returned' })
  async getAnalytics(
    @CurrentUser('id') userId: string,
    @Query() query: AnalyticsQueryDto,
  ) {
    return this.nutritionService.getAnalytics(
      userId,
      query.range ?? '7d',
      query.endDate,
    );
  }

  @Put('goals')
  @ApiOperation({ summary: 'Update nutrition macro and hydration targets' })
  @ApiResponse({ status: 200, description: 'Nutrition goals updated' })
  @ApiResponse({
    status: 400,
    description: 'Validation failed or below minimum safe calorie floor',
  })
  async updateGoals(
    @CurrentUser('id') userId: string,
    @Body() dto: UpdateNutritionGoalsDto,
  ) {
    return this.nutritionService.updateGoals(userId, dto);
  }
}
