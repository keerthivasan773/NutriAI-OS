import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  Query,
  UseGuards,
  ParseIntPipe,
  DefaultValuePipe,
  Headers,
} from '@nestjs/common';
import { WorkoutsService } from './workouts.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiQuery,
  ApiResponse,
  ApiHeader,
} from '@nestjs/swagger';
import { LogWorkoutDto } from './dto/workout.dto';
import { IdempotencyService } from '../common/services/idempotency.service';

@ApiTags('Workouts')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('api/v1/workouts')
export class WorkoutsController {
  constructor(
    private readonly workoutsService: WorkoutsService,
    private readonly idempotencyService: IdempotencyService,
  ) {}

  // GET /api/v1/workouts/history
  @ApiOperation({ summary: 'Get workout history with pagination' })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'offset', required: false, type: Number })
  @ApiQuery({ name: 'startDate', required: false, type: String })
  @ApiQuery({ name: 'endDate', required: false, type: String })
  // Flutter also sends 'start' and 'end' — alias support
  @ApiQuery({ name: 'start', required: false, type: String })
  @ApiQuery({ name: 'end', required: false, type: String })
  @Get('history')
  getHistory(
    @CurrentUser('id') userId: string,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit: number,
    @Query('offset', new DefaultValuePipe(0), ParseIntPipe) offset: number,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('start') start?: string,
    @Query('end') end?: string,
  ) {
    return this.workoutsService.getHistory(
      userId,
      limit,
      offset,
      startDate ?? start,
      endDate ?? end,
    );
  }

  // GET /api/v1/workouts/daily
  @ApiOperation({ summary: 'Get daily workout session' })
  @ApiQuery({ name: 'date', required: true, example: '2026-08-13' })
  @ApiResponse({ status: 200, description: 'Daily workout returned' })
  @ApiResponse({ status: 404, description: 'No workout for this date' })
  @Get('daily')
  getDailyWorkout(
    @CurrentUser('id') userId: string,
    @Query('date') date: string,
  ) {
    return this.workoutsService.getDailyWorkout(userId, date);
  }

  // GET /api/v1/workouts/goals
  @ApiOperation({ summary: 'Get workout goals for authenticated user' })
  @ApiResponse({ status: 200, description: 'Workout goals returned' })
  @Get('goals')
  getGoals(@CurrentUser('id') userId: string) {
    return this.workoutsService.getGoals(userId);
  }

  // GET /api/v1/workouts/session/:sessionId
  @ApiOperation({ summary: 'Get a specific workout session by ID' })
  @ApiResponse({ status: 200, description: 'Workout session returned' })
  @ApiResponse({ status: 404, description: 'Session not found or forbidden' })
  @Get('session/:sessionId')
  getSession(
    @CurrentUser('id') userId: string,
    @Param('sessionId') sessionId: string,
  ) {
    return this.workoutsService.getSession(userId, sessionId);
  }

  // POST /api/v1/workouts/log
  @ApiOperation({ summary: 'Log a completed workout session' })
  @ApiHeader({ name: 'x-idempotency-key', required: false })
  @ApiResponse({ status: 201, description: 'Workout logged successfully' })
  @ApiResponse({ status: 409, description: 'Idempotency key reused with different request payload' })
  @Post('log')
  logWorkout(
    @CurrentUser('id') userId: string,
    @Body() logWorkoutDto: LogWorkoutDto,
    @Headers('x-idempotency-key') idempotencyKey?: string,
  ) {
    return this.idempotencyService.processIdempotentOperation(
      userId,
      idempotencyKey,
      'LOG_WORKOUT',
      logWorkoutDto,
      () => this.workoutsService.logWorkout(userId, logWorkoutDto),
    );
  }

  // POST /api/v1/workouts/:sessionId/complete
  @ApiOperation({ summary: 'Mark a workout session as complete' })
  @ApiResponse({ status: 201, description: 'Workout marked as completed' })
  @ApiResponse({ status: 404, description: 'Session not found or forbidden' })
  @Post(':sessionId/complete')
  completeWorkout(
    @CurrentUser('id') userId: string,
    @Param('sessionId') sessionId: string,
  ) {
    return this.workoutsService.completeWorkout(userId, sessionId);
  }
}
