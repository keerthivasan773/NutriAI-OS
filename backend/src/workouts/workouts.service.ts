import { Injectable, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { LogWorkoutDto } from './dto/workout.dto';

// Helper: map a Prisma WorkoutSession (with exercises+sets) to the Flutter API contract
function mapSession(session: any) {
  return {
    id: session.id,
    workoutId: session.id,        // Flutter DTO expects workoutId — use session id as stable ref
    workoutName: session.name,
    date: session.date instanceof Date
      ? session.date.toISOString().split('T')[0]
      : session.date,
    duration: session.duration,
    caloriesBurned: session.caloriesBurned,
    notes: session.notes ?? null,
    status: session.status,
    completedAt: session.completedAt ? session.completedAt.toISOString() : null,
    exercises: (session.exercises ?? []).map((ex: any) => ({
      id: ex.id,
      name: ex.name,
      muscleGroup: ex.muscleGroup,
      equipment: ex.equipment,
      movementPattern: ex.movementPattern,
      notes: ex.notes ?? null,
      sets: (ex.sets ?? []).map((s: any) => ({
        id: s.id,
        setNumber: s.setNumber,
        reps: s.reps,
        weight: s.weight,
        rpe: s.rpe ?? null,
        isCompleted: s.isCompleted,
      })),
    })),
  };
}

@Injectable()
export class WorkoutsService {
  constructor(private prisma: PrismaService) {}

  // GET /history
  async getHistory(
    userId: string,
    limit: number,
    offset: number,
    startDate?: string,
    endDate?: string,
  ) {
    if (limit < 1 || limit > 100) {
      throw new BadRequestException('limit must be between 1 and 100');
    }
    if (offset < 0) {
      throw new BadRequestException('offset cannot be negative');
    }

    const whereClause: any = { userId };

    if (startDate || endDate) {
      whereClause.date = {};
      let start: Date | null = null;
      let end: Date | null = null;

      if (startDate) {
        start = new Date(startDate);
        if (isNaN(start.getTime())) {
          throw new BadRequestException('Invalid startDate format');
        }
        whereClause.date.gte = start;
      }
      if (endDate) {
        end = new Date(endDate);
        if (isNaN(end.getTime())) {
          throw new BadRequestException('Invalid endDate format');
        }
        whereClause.date.lte = end;
      }

      if (start && end && start > end) {
        throw new BadRequestException('startDate cannot be after endDate');
      }
    }

    const [workouts, total] = await Promise.all([
      this.prisma.workoutSession.findMany({
        where: whereClause,
        take: limit,
        skip: offset,
        orderBy: { date: 'desc' },
        include: { exercises: { include: { sets: true } } },
      }),
      this.prisma.workoutSession.count({ where: whereClause }),
    ]);

    return {
      data: workouts.map(mapSession),
      meta: { limit, offset, total },
    };
  }

  // GET /daily
  async getDailyWorkout(userId: string, dateStr: string) {
    const targetDate = new Date(dateStr);
    if (isNaN(targetDate.getTime())) {
      throw new BadRequestException('Invalid date format');
    }
    targetDate.setUTCHours(0, 0, 0, 0);
    const nextDate = new Date(targetDate);
    nextDate.setUTCDate(nextDate.getUTCDate() + 1);

    const session = await this.prisma.workoutSession.findFirst({
      where: {
        userId,
        date: { gte: targetDate, lt: nextDate },
      },
      include: { exercises: { include: { sets: true } } },
      orderBy: { createdAt: 'desc' },
    });

    if (!session) {
      throw new NotFoundException('No workout session found for this date');
    }

    return mapSession(session);
  }

  // GET /session/:sessionId
  async getSession(userId: string, sessionId: string) {
    const session = await this.prisma.workoutSession.findUnique({
      where: { id: sessionId },
      include: { exercises: { include: { sets: true } } },
    });

    if (!session || session.userId !== userId) {
      throw new NotFoundException('Workout session not found');
    }

    return mapSession(session);
  }

  // GET /goals
  async getGoals(userId: string) {
    const goals = await this.prisma.workoutGoal.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
    return goals.map((g) => ({
      id: g.id,
      title: g.title,
      targetValue: g.targetValue,
      currentValue: g.currentValue,
      unit: g.unit,
    }));
  }

  // POST /log
  async logWorkout(userId: string, dto: LogWorkoutDto) {
    const session = await this.prisma.workoutSession.create({
      data: {
        userId,
        name: dto.name,
        date: new Date(dto.date),
        duration: dto.duration,
        caloriesBurned: dto.caloriesBurned ?? 0,
        notes: dto.notes,
        status: 'COMPLETED',
        completedAt: new Date(),
        exercises: {
          create: dto.exercises.map((ex) => ({
            name: ex.name,
            muscleGroup: ex.muscleGroup,
            equipment: ex.equipment,
            movementPattern: ex.movementPattern,
            notes: ex.notes,
            sets: {
              create: ex.sets.map((s) => ({
                setNumber: s.setNumber,
                reps: s.reps,
                weight: s.weight,
                rpe: s.rpe,
                isCompleted: s.isCompleted ?? true,
              })),
            },
          })),
        },
      },
      include: { exercises: { include: { sets: true } } },
    });

    return mapSession(session);
  }

  // POST /:sessionId/complete
  async completeWorkout(userId: string, sessionId: string) {
    const session = await this.prisma.workoutSession.findUnique({
      where: { id: sessionId },
    });

    if (!session || session.userId !== userId) {
      throw new NotFoundException('Workout session not found');
    }

    if (session.status === 'COMPLETED') {
      throw new ConflictException('Workout session is already completed');
    }

    const updated = await this.prisma.workoutSession.update({
      where: { id: sessionId },
      data: { status: 'COMPLETED', completedAt: new Date() },
      include: { exercises: { include: { sets: true } } },
    });

    return mapSession(updated);
  }
}
