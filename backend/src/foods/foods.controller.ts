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
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiHeader,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { UserThrottlerGuard } from '../common/guards/user-throttler.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { IdempotencyService } from '../common/services/idempotency.service';
import { FoodsService } from './foods.service';
import {
  CreateCustomFoodDto,
  CreateCustomRecipeDto,
  SearchFoodsQueryDto,
  SubstitutesQueryDto,
  ToggleFavoriteDto,
} from './dto/foods.dto';

@ApiTags('Foods')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, UserThrottlerGuard)
@Controller('api/v1/foods')
export class FoodsController {
  constructor(
    private readonly foodsService: FoodsService,
    private readonly idempotencyService: IdempotencyService,
  ) {}

  @Get('search')
  @ApiOperation({ summary: 'Search Indian and global food catalog' })
  @ApiResponse({ status: 200, description: 'Matching food catalog items returned' })
  async searchFoods(
    @CurrentUser('id') userId: string,
    @Query() query: SearchFoodsQueryDto,
  ) {
    return this.foodsService.searchFoods(userId, query);
  }

  @Post('custom')
  @ApiOperation({ summary: 'Create a private custom food item' })
  @ApiHeader({ name: 'x-idempotency-key', required: false })
  @ApiResponse({ status: 201, description: 'Custom food created' })
  @ApiResponse({ status: 409, description: 'Idempotency key conflict' })
  async createCustomFood(
    @CurrentUser('id') userId: string,
    @Body() dto: CreateCustomFoodDto,
    @Headers('x-idempotency-key') idempotencyKey?: string,
  ) {
    return this.idempotencyService.processIdempotentOperation(
      userId,
      idempotencyKey,
      'CREATE_CUSTOM_FOOD',
      dto,
      () => this.foodsService.createCustomFood(userId, dto),
    );
  }

  @Delete('custom/:id')
  @ApiOperation({ summary: 'Delete a user-owned custom food item' })
  @ApiResponse({ status: 200, description: 'Custom food deleted' })
  @ApiResponse({ status: 403, description: 'Cannot delete global catalog food' })
  @ApiResponse({ status: 404, description: 'Custom food not found' })
  async deleteCustomFood(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.foodsService.deleteCustomFood(userId, id);
  }

  @Post('favorites/:foodItemId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Toggle or set favorite status for a visible food item' })
  @ApiResponse({ status: 200, description: 'Favorite status updated' })
  @ApiResponse({ status: 404, description: 'Food item not found' })
  async toggleFavorite(
    @CurrentUser('id') userId: string,
    @Param('foodItemId', ParseUUIDPipe) foodItemId: string,
    @Body() dto: ToggleFavoriteDto,
  ) {
    return this.foodsService.toggleFavorite(userId, foodItemId, dto ?? {});
  }

  @Get('recipes')
  @ApiOperation({ summary: 'List user custom recipes' })
  @ApiResponse({ status: 200, description: 'User custom recipes returned' })
  async getRecipes(@CurrentUser('id') userId: string) {
    return this.foodsService.getRecipes(userId);
  }

  @Post('recipes')
  @ApiOperation({ summary: 'Create a user custom recipe with server-computed per-serving macros' })
  @ApiHeader({ name: 'x-idempotency-key', required: false })
  @ApiResponse({ status: 201, description: 'Custom recipe created' })
  @ApiResponse({ status: 409, description: 'Idempotency key conflict' })
  async createRecipe(
    @CurrentUser('id') userId: string,
    @Body() dto: CreateCustomRecipeDto,
    @Headers('x-idempotency-key') idempotencyKey?: string,
  ) {
    return this.idempotencyService.processIdempotentOperation(
      userId,
      idempotencyKey,
      'CREATE_RECIPE',
      dto,
      () => this.foodsService.createRecipe(userId, dto),
    );
  }

  @Delete('recipes/:id')
  @ApiOperation({ summary: 'Delete a user custom recipe' })
  @ApiResponse({ status: 200, description: 'Custom recipe deleted' })
  @ApiResponse({ status: 404, description: 'Recipe not found' })
  async deleteRecipe(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.foodsService.deleteRecipe(userId, id);
  }

  @Get('barcode/:code')
  @ApiOperation({ summary: 'Look up a global or user-owned food catalog item by EAN/UPC/GTIN barcode' })
  @ApiResponse({ status: 200, description: 'Catalog item found' })
  @ApiResponse({ status: 400, description: 'Invalid barcode format' })
  @ApiResponse({ status: 404, description: 'Barcode not found in visible catalog' })
  async lookupBarcode(
    @CurrentUser('id') userId: string,
    @Param('code') code: string,
  ) {
    return this.foodsService.lookupByBarcode(userId, code);
  }

  @Get(':foodItemId/substitutes')
  @ApiOperation({ summary: 'Get allergen-safe, macro-matched food substitutes' })
  @ApiResponse({ status: 200, description: 'Substitutes returned' })
  @ApiResponse({ status: 404, description: 'Source food item not found' })
  async getSubstitutes(
    @CurrentUser('id') userId: string,
    @Param('foodItemId', ParseUUIDPipe) foodItemId: string,
    @Query() query: SubstitutesQueryDto,
  ) {
    return this.foodsService.getSubstitutes(userId, foodItemId, query);
  }
}
