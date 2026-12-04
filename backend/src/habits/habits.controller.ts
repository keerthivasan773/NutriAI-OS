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
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { IdempotencyService } from '../common/services/idempotency.service';
import {
  HabitDateQueryDto,
  HabitSummaryQueryDto,
  ToggleHabitDto,
} from './dto/habits.dto';
import { HabitsService } from './habits.service';

@ApiTags('Habits')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('api/v1/habits')
export class HabitsController {
  constructor(
    private readonly habitsService: HabitsService,
    private readonly idempotencyService: IdempotencyService,
  ) {}

  @ApiOperation({ summary: 'Get daily habit checklist & streaks' })
  @Get('daily')
  getDaily(
    @CurrentUser('id') userId: string,
    @Query() query: HabitDateQueryDto,
  ) {
    return this.habitsService.getDailyHabits(userId, query.date);
  }

  @ApiOperation({ summary: 'Get 7d/30d habit consistency summary' })
  @Get('summary')
  getSummary(
    @CurrentUser('id') userId: string,
    @Query() query: HabitSummaryQueryDto,
  ) {
    return this.habitsService.getHabitSummary(userId, query.range ?? '7d');
  }

  @ApiOperation({ summary: 'Log or toggle a daily habit check-in' })
  @ApiHeader({ name: 'x-idempotency-key', required: false })
  @Post('daily')
  upsertDailyHabit(
    @CurrentUser('id') userId: string,
    @Body() dto: ToggleHabitDto,
    @Headers('x-idempotency-key') idempotencyKey?: string,
  ) {
    return this.idempotencyService.processIdempotentOperation(
      userId,
      idempotencyKey,
      `TOGGLE_HABIT_${dto.date}_${dto.habitKey}`,
      dto,
      () => this.habitsService.toggleHabit(userId, dto),
    );
  }

  @ApiOperation({ summary: 'Toggle a daily habit check-in' })
  @ApiHeader({ name: 'x-idempotency-key', required: false })
  @Post('toggle')
  toggleHabit(
    @CurrentUser('id') userId: string,
    @Body() dto: ToggleHabitDto,
    @Headers('x-idempotency-key') idempotencyKey?: string,
  ) {
    return this.idempotencyService.processIdempotentOperation(
      userId,
      idempotencyKey,
      `TOGGLE_HABIT_${dto.date}_${dto.habitKey}`,
      dto,
      () => this.habitsService.toggleHabit(userId, dto),
    );
  }

  @ApiOperation({ summary: 'Delete an owned habit log entry' })
  @Delete(':id')
  deleteHabit(
    @CurrentUser('id') userId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.habitsService.deleteHabitLog(userId, id);
  }
}
