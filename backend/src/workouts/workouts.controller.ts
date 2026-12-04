import {
  Body,
  Controller,
  DefaultValuePipe,
  Delete,
  Get,
  Headers,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Patch,
  Post,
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
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { IdempotencyService } from '../common/services/idempotency.service';
import {
  CompleteWorkoutDto,
  ExerciseHistoryQueryDto,
  GenerateWorkoutPlanDto,
  LogWorkoutDto,
  OverloadQueryDto,
  StartWorkoutSessionDto,
  UpdateWorkoutSessionDto,
} from './dto/workout.dto';
import { WorkoutsService } from './workouts.service';

@ApiTags('Workouts')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('api/v1/workouts')
export class WorkoutsController {
  constructor(
    private readonly workoutsService: WorkoutsService,
    private readonly idempotencyService: IdempotencyService,
  ) {}

  @ApiOperation({ summary: 'Get workout history with pagination' })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'offset', required: false, type: Number })
  @ApiQuery({ name: 'startDate', required: false, type: String })
  @ApiQuery({ name: 'endDate', required: false, type: String })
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

  @ApiOperation({ summary: 'Get daily workout session' })
  @ApiQuery({ name: 'date', required: true, example: '2026-12-02' })
  @ApiResponse({ status: 200, description: 'Daily workout returned' })
  @ApiResponse({ status: 404, description: 'No workout for this date' })
  @Get('daily')
  getDailyWorkout(
    @CurrentUser('id') userId: string,
    @Query('date') date: string,
  ) {
    return this.workoutsService.getDailyWorkout(userId, date);
  }

  @ApiOperation({ summary: 'Get workout goals for authenticated user' })
  @Get('goals')
  getGoals(@CurrentUser('id') userId: string) {
    return this.workoutsService.getGoals(userId);
  }

  @ApiOperation({ summary: 'Get user Personal Records (PRs)' })
  @ApiQuery({ name: 'exerciseName', required: false, type: String })
  @Get('prs')
  getPersonalRecords(
    @CurrentUser('id') userId: string,
    @Query('exerciseName') exerciseName?: string,
  ) {
    return this.workoutsService.getPersonalRecords(userId, exerciseName);
  }

  @ApiOperation({ summary: 'Get deterministic progressive overload suggestions' })
  @Get('overload-suggestions')
  getOverloadSuggestions(
    @CurrentUser('id') userId: string,
    @Query() query: OverloadQueryDto,
  ) {
    return this.workoutsService.getOverloadSuggestions(userId, query);
  }

  @ApiOperation({ summary: 'Get current active workout plan and saved plans' })
  @Get('plans/current')
  getCurrentPlan(@CurrentUser('id') userId: string) {
    return this.workoutsService.getCurrentPlan(userId);
  }

  @ApiOperation({ summary: 'Get chronological exercise performance history' })
  @Get('exercises/history')
  getExerciseHistory(
    @CurrentUser('id') userId: string,
    @Query() query: ExerciseHistoryQueryDto,
  ) {
    return this.workoutsService.getExerciseHistory(userId, query);
  }

  @ApiOperation({ summary: 'Get a specific workout session by ID' })
  @ApiResponse({ status: 200, description: 'Workout session returned' })
  @ApiResponse({ status: 404, description: 'Session not found or forbidden' })
  @Get('session/:sessionId')
  getSession(
    @CurrentUser('id') userId: string,
    @Param('sessionId', new ParseUUIDPipe()) sessionId: string,
  ) {
    return this.workoutsService.getSession(userId, sessionId);
  }

  @ApiOperation({ summary: 'Generate an equipment-aware weekly training split' })
  @ApiHeader({ name: 'x-idempotency-key', required: false })
  @Post('plans/generate')
  generatePlan(
    @CurrentUser('id') userId: string,
    @Body() dto: GenerateWorkoutPlanDto,
    @Headers('x-idempotency-key') idempotencyKey?: string,
  ) {
    return this.idempotencyService.processIdempotentOperation(
      userId,
      idempotencyKey,
      'GENERATE_WORKOUT_PLAN',
      dto,
      () => this.workoutsService.generatePlan(userId, dto),
    );
  }

  @ApiOperation({ summary: 'Activate an owned workout plan' })
  @Patch('plans/:planId/activate')
  activatePlan(
    @CurrentUser('id') userId: string,
    @Param('planId', new ParseUUIDPipe()) planId: string,
  ) {
    return this.workoutsService.activatePlan(userId, planId);
  }

  @ApiOperation({ summary: 'Start an IN_PROGRESS workout session from a plan day or scratch' })
  @ApiHeader({ name: 'x-idempotency-key', required: false })
  @Post('sessions/start')
  startSession(
    @CurrentUser('id') userId: string,
    @Body() dto: StartWorkoutSessionDto,
    @Headers('x-idempotency-key') idempotencyKey?: string,
  ) {
    return this.idempotencyService.processIdempotentOperation(
      userId,
      idempotencyKey,
      'START_WORKOUT_SESSION',
      dto,
      () => this.workoutsService.startSession(userId, dto),
    );
  }

  @ApiOperation({ summary: 'Update exercises & sets on an IN_PROGRESS workout session' })
  @ApiHeader({ name: 'x-idempotency-key', required: false })
  @Patch('session/:sessionId')
  updateSession(
    @CurrentUser('id') userId: string,
    @Param('sessionId', new ParseUUIDPipe()) sessionId: string,
    @Body() dto: UpdateWorkoutSessionDto,
    @Headers('x-idempotency-key') idempotencyKey?: string,
  ) {
    return this.idempotencyService.processIdempotentOperation(
      userId,
      idempotencyKey,
      `UPDATE_WORKOUT_SESSION_${sessionId}`,
      { sessionId, ...dto },
      () => this.workoutsService.updateSession(userId, sessionId, dto),
    );
  }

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

  @ApiOperation({ summary: 'Mark a workout session as complete and evaluate PRs' })
  @ApiHeader({ name: 'x-idempotency-key', required: false })
  @ApiResponse({ status: 201, description: 'Workout marked as completed' })
  @ApiResponse({ status: 404, description: 'Session not found or forbidden' })
  @ApiResponse({ status: 409, description: 'Workout session already completed' })
  @Post(':sessionId/complete')
  completeWorkout(
    @CurrentUser('id') userId: string,
    @Param('sessionId', new ParseUUIDPipe()) sessionId: string,
    @Body() dto?: CompleteWorkoutDto,
    @Headers('x-idempotency-key') idempotencyKey?: string,
  ) {
    return this.idempotencyService.processIdempotentOperation(
      userId,
      idempotencyKey,
      `COMPLETE_WORKOUT_${sessionId}`,
      { sessionId, ...(dto ?? {}) },
      () => this.workoutsService.completeWorkout(userId, sessionId, dto),
    );
  }

  @ApiOperation({ summary: 'Delete an owned workout session and reconcile PRs' })
  @Delete(':sessionId')
  deleteSession(
    @CurrentUser('id') userId: string,
    @Param('sessionId', new ParseUUIDPipe()) sessionId: string,
  ) {
    return this.workoutsService.deleteSession(userId, sessionId);
  }
}
