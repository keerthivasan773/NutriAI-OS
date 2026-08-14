import { Controller, Get, Post, Body, Query, UseGuards, Headers } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery, ApiHeader } from '@nestjs/swagger';
import { NutritionService } from './nutrition.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { CreateMealDto, CreateWaterLogDto } from './dto/nutrition.dto';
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
  async getDailyNutrition(@CurrentUser('id') userId: string, @Query('date') date: string) {
    if (!date) {
      throw new Error('Date is required');
    }
    return this.nutritionService.getDailyNutrition(userId, date);
  }

  @Get('meals')
  @ApiOperation({ summary: 'Get meals for a specific date' })
  @ApiQuery({ name: 'date', required: true, example: '2026-08-12' })
  @ApiResponse({ status: 200, description: 'List of meals returned' })
  async getMeals(@CurrentUser('id') userId: string, @Query('date') date: string) {
    if (!date) {
      throw new Error('Date is required');
    }
    return this.nutritionService.getMeals(userId, date);
  }

  @Post('meals')
  @ApiOperation({ summary: 'Log a new meal' })
  @ApiHeader({ name: 'x-idempotency-key', required: false })
  @ApiResponse({ status: 201, description: 'Meal successfully logged' })
  @ApiResponse({ status: 409, description: 'Idempotency key reused with different request payload' })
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

  @Get('water')
  @ApiOperation({ summary: 'Get water logs for a specific date' })
  @ApiQuery({ name: 'date', required: true, example: '2026-08-12' })
  @ApiResponse({ status: 200, description: 'List of water logs returned' })
  async getWater(@CurrentUser('id') userId: string, @Query('date') date: string) {
    if (!date) {
      throw new Error('Date is required');
    }
    return this.nutritionService.getWater(userId, date);
  }

  @Post('water')
  @ApiOperation({ summary: 'Log water intake' })
  @ApiHeader({ name: 'x-idempotency-key', required: false })
  @ApiResponse({ status: 201, description: 'Water successfully logged' })
  @ApiResponse({ status: 409, description: 'Idempotency key reused with different request payload' })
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
}

