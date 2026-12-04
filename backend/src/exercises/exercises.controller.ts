import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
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
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { IdempotencyService } from '../common/services/idempotency.service';
import {
  CatalogQueryDto,
  CreateCustomExerciseDto,
} from './dto/exercises.dto';
import { ExercisesService } from './exercises.service';

@ApiTags('Exercises')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('api/v1/exercises')
export class ExercisesController {
  constructor(
    private readonly exercisesService: ExercisesService,
    private readonly idempotencyService: IdempotencyService,
  ) {}

  @ApiOperation({ summary: 'Search curated and private custom exercise catalog' })
  @ApiResponse({ status: 200, description: 'Matching exercise catalog items returned' })
  @Get('catalog')
  searchCatalog(
    @CurrentUser('id') userId: string,
    @Query() query: CatalogQueryDto,
  ) {
    return this.exercisesService.searchCatalog(userId, query);
  }

  @ApiOperation({ summary: 'Get exercise catalog item details by ID' })
  @ApiResponse({ status: 200, description: 'Exercise catalog item returned' })
  @ApiResponse({ status: 404, description: 'Exercise not found' })
  @Get(':id')
  getById(
    @CurrentUser('id') userId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.exercisesService.getById(userId, id);
  }

  @ApiOperation({ summary: 'Create a private custom exercise for authenticated user' })
  @ApiHeader({ name: 'x-idempotency-key', required: false })
  @ApiResponse({ status: 201, description: 'Custom exercise created' })
  @Post('custom')
  createCustom(
    @CurrentUser('id') userId: string,
    @Body() dto: CreateCustomExerciseDto,
    @Headers('x-idempotency-key') idempotencyKey?: string,
  ) {
    return this.idempotencyService.processIdempotentOperation(
      userId,
      idempotencyKey,
      'CREATE_CUSTOM_EXERCISE',
      dto,
      () => this.exercisesService.createCustomExercise(userId, dto),
    );
  }

  @ApiOperation({ summary: 'Delete a private custom exercise by ID' })
  @ApiResponse({ status: 200, description: 'Custom exercise deleted' })
  @ApiResponse({ status: 403, description: 'Cannot delete global system exercise' })
  @ApiResponse({ status: 404, description: 'Custom exercise not found' })
  @Delete('custom/:id')
  deleteCustomAlias(
    @CurrentUser('id') userId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.exercisesService.deleteCustomExercise(userId, id);
  }

  @ApiOperation({ summary: 'Delete an owned custom exercise by ID' })
  @ApiResponse({ status: 200, description: 'Custom exercise deleted' })
  @Delete(':id')
  deleteCustom(
    @CurrentUser('id') userId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.exercisesService.deleteCustomExercise(userId, id);
  }
}
