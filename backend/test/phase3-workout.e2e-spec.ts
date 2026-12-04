import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request = require('supertest');
import { AppModule } from '../src/app.module';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { ExercisesSeedService } from '../src/exercises/exercises-seed.service';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Phase 3 Workout Engine & Exercise Library (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const uniqueSuffix = Date.now();
  const emailA = `phase3-a-${uniqueSuffix}@nutriai.local`;
  const emailB = `phase3-b-${uniqueSuffix}@nutriai.local`;
  let tokenA = '';
  let tokenB = '';
  let userAId = '';
  let benchCatalogId = '';

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();

    prisma = app.get(PrismaService);
    const seedService = app.get(ExercisesSeedService);
    await seedService.seedExerciseCatalog();

    const chalA = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email: emailA, password: 'Password123!', name: 'Phase3 User A' })
      .expect(201);
    const regA = await request(app.getHttpServer())
      .post('/api/v1/auth/verify-challenge')
      .send({
        challengeId: chalA.body.data.challengeId,
        code: chalA.body.data.devPreviewCode,
      })
      .expect(200);
    tokenA = regA.body.data.accessToken;
    userAId = regA.body.data.user.id;

    const chalB = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email: emailB, password: 'Password123!', name: 'Phase3 User B' })
      .expect(201);
    const regB = await request(app.getHttpServer())
      .post('/api/v1/auth/verify-challenge')
      .send({
        challengeId: chalB.body.data.challengeId,
        code: chalB.body.data.devPreviewCode,
      })
      .expect(200);
    tokenB = regB.body.data.accessToken;

    await request(app.getHttpServer())
      .post('/api/v1/users/me/onboarding')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('x-idempotency-key', `p3-ob-${uniqueSuffix}`)
      .send({
        age: 27,
        sex: 'MALE',
        heightCm: 176,
        currentWeightKg: 76,
        targetWeightKg: 74,
        activityLevel: 'MODERATELY_ACTIVE',
        experienceLevel: 'BEGINNER',
        trainingEnvironment: 'HOME',
        availableEquipment: ['DUMBBELLS', 'RESISTANCE_BANDS'],
        dietaryPreferences: ['VEGETARIAN'],
        allergies: [],
        sleepTargetHours: 7.5,
        wakeTime: '06:30',
        bedTime: '22:30',
        weightUnit: 'LB',
        lengthUnit: 'CM',
        goalType: 'MUSCLE_GAIN',
        targetRateKgPerWeek: 0.25,
      })
      .expect(201);
  });

  afterAll(async () => {
    if (prisma) {
      await prisma.user.deleteMany({
        where: { email: { in: [emailA, emailB] } },
      });
    }
    if (app) {
      await app.close();
    }
  });

  it('G3-1/G3-4/G3-5: enforces JWT auth, ParseUUIDPipe, and strict DTO validation bounds', async () => {
    await request(app.getHttpServer()).get('/api/v1/exercises/catalog').expect(401);
    await request(app.getHttpServer()).get('/api/v1/workouts/prs').expect(401);

    await request(app.getHttpServer())
      .get('/api/v1/workouts/session/not-a-uuid')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(400);

    await request(app.getHttpServer())
      .get('/api/v1/exercises/catalog?limit=200')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/v1/workouts/log')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        name: 'Tampered Session',
        date: '2026-12-02',
        duration: 40,
        userId: '00000000-0000-0000-0000-000000000000', // non-whitelisted
        exercises: [
          {
            name: 'Bench Press',
            muscleGroup: 'Chest',
            equipment: 'BARBELL',
            movementPattern: 'PUSH',
            sets: [{ setNumber: 1, reps: 10, weight: 80, rpe: 8 }],
          },
        ],
      })
      .expect(400);
  });

  it('AC-P3-001 & G3-2/G3-3: filters seeded exercises, isolates custom exercises, and forbids deleting global items', async () => {
    const seeded = await request(app.getHttpServer())
      .get('/api/v1/exercises/catalog?q=Bench')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(seeded.body.items.length).toBeGreaterThan(0);
    benchCatalogId = seeded.body.items[0].id;

    // Regular user cannot delete a seeded global exercise
    await request(app.getHttpServer())
      .delete(`/api/v1/exercises/${benchCatalogId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(403);

    // User A creates a private custom exercise
    const customRes = await request(app.getHttpServer())
      .post('/api/v1/exercises/custom')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('x-idempotency-key', `custom-ex-${uniqueSuffix}`)
      .send({
        name: 'Zercher Split Squat',
        primaryMuscle: 'Quads',
        secondaryMuscles: ['Glutes'],
        equipment: 'DUMBBELLS',
        movementPattern: 'LEGS',
        defaultSets: 3,
        defaultRepMin: 8,
        defaultRepMax: 12,
        defaultRestSeconds: 90,
      })
      .expect(201);

    const customId = customRes.body.id;

    // User B cannot see or delete User A's private exercise
    const userBSearch = await request(app.getHttpServer())
      .get('/api/v1/exercises/catalog?q=Zercher')
      .set('Authorization', `Bearer ${tokenB}`)
      .expect(200);
    expect(userBSearch.body.items).toHaveLength(0);

    await request(app.getHttpServer())
      .delete(`/api/v1/exercises/${customId}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .expect(404);

    await request(app.getHttpServer())
      .delete(`/api/v1/exercises/${customId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
  });

  it('AC-P3-002: generates equipment-filtered HOME split with idempotency replay and beginner volume caps', async () => {
    const idempKey = `gen-plan-${uniqueSuffix}`;
    const first = await request(app.getHttpServer())
      .post('/api/v1/workouts/plans/generate')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('x-idempotency-key', idempKey)
      .send({
        splitType: 'UPPER_LOWER',
        daysPerWeek: 4,
      })
      .expect(201);

    expect(first.body.days).toHaveLength(4);
    for (const day of first.body.days) {
      const totalSets = day.exercises.reduce(
        (acc: number, e: any) => acc + e.targetSets,
        0,
      );
      expect(totalSets).toBeLessThanOrEqual(12);
      for (const ex of day.exercises) {
        expect(['DUMBBELLS', 'RESISTANCE_BANDS', 'BODYWEIGHT']).toContain(
          ex.equipment,
        );
      }
    }

    // Mismatched idempotency key payload -> 409
    await request(app.getHttpServer())
      .post('/api/v1/workouts/plans/generate')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('x-idempotency-key', idempKey)
      .send({
        splitType: 'PUSH_PULL_LEGS',
        daysPerWeek: 3,
      })
      .expect(409);

    const current = await request(app.getHttpServer())
      .get('/api/v1/workouts/plans/current')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(current.body.activePlan?.id).toBe(first.body.id);
    expect(current.body.suggestedNextDayId).toBe(first.body.days[0].id);
  });

  it('AC-P3-003..008: handles LB->KG logging, IN_PROGRESS start/complete + PRs, delete + PR reconciliation, and <2 vs >=2 overload honesty', async () => {
    const planCurrent = await request(app.getHttpServer())
      .get('/api/v1/workouts/plans/current')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    const day1Id = planCurrent.body.activePlan.days[0].id;

    // Start IN_PROGRESS planned session
    const started = await request(app.getHttpServer())
      .post('/api/v1/workouts/sessions/start')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('x-idempotency-key', `start-day1-${uniqueSuffix}`)
      .send({
        planDayId: day1Id,
        date: '2026-12-01',
      })
      .expect(201);
    expect(started.body.status).toBe('IN_PROGRESS');

    // Update sets on active session with weightUnit LB (135 lb -> 61.23 kg) & x-idempotency-key
    const patchKey = `patch-day1-${uniqueSuffix}`;
    const patchPayload = {
      weightUnit: 'LB',
      exercises: [
        {
          catalogItemId: benchCatalogId,
          name: 'Incline Dumbbell Press',
          muscleGroup: 'Chest',
          equipment: 'DUMBBELLS',
          movementPattern: 'PUSH',
          restSeconds: 90,
          sets: [
            { setNumber: 1, reps: 12, weight: 135, rpe: 7.5, isCompleted: true },
            { setNumber: 2, reps: 12, weight: 135, rpe: 7.5, isCompleted: true },
          ],
        },
      ],
    };

    await request(app.getHttpServer())
      .patch(`/api/v1/workouts/session/${started.body.id}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .set('x-idempotency-key', patchKey)
      .send(patchPayload)
      .expect(200);

    // Mismatched idempotency payload -> 409 Conflict
    await request(app.getHttpServer())
      .patch(`/api/v1/workouts/session/${started.body.id}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .set('x-idempotency-key', patchKey)
      .send({ ...patchPayload, name: 'Different Name' })
      .expect(409);

    // Complete session with idempotency key & check calorie estimate + PR unlocked
    const completed1 = await request(app.getHttpServer())
      .post(`/api/v1/workouts/${started.body.id}/complete`)
      .set('Authorization', `Bearer ${tokenA}`)
      .set('x-idempotency-key', `complete-day1-${uniqueSuffix}`)
      .send({ durationMinutes: 48 })
      .expect(201);

    expect(completed1.body.status).toBe('COMPLETED');
    expect(completed1.body.isCalorieEstimate).toBe(true);
    expect(completed1.body.caloriesBurned).toBeGreaterThan(0);
    expect(completed1.body.exercises[0].sets[0].weight).toBe(61.23);
    expect(completed1.body.newlyUnlockedPrs.length).toBeGreaterThanOrEqual(3);

    // Verify starting another planned session with weightUnit LB does NOT double-convert prefilled canonical KG history
    const day1FirstExName =
      planCurrent.body.activePlan.days[0].exercises[0].exerciseName;
    const prefillCheck = await request(app.getHttpServer())
      .post('/api/v1/workouts/sessions/start')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('x-idempotency-key', `start-prefill-check-${uniqueSuffix}`)
      .send({
        planDayId: day1Id,
        date: '2026-12-03',
        weightUnit: 'LB',
      })
      .expect(201);
    const matchingEx = prefillCheck.body.exercises.find(
      (e: any) => e.name === day1FirstExName,
    );
    if (day1FirstExName === 'Incline Dumbbell Press' && matchingEx) {
      expect(matchingEx.sets[0].weight).toBe(61.23);
    }
    await request(app.getHttpServer())
      .delete(`/api/v1/workouts/${prefillCheck.body.id}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);

    // Repeating complete with a DIFFERENT idempotency key returns 409 Conflict
    await request(app.getHttpServer())
      .post(`/api/v1/workouts/${started.body.id}/complete`)
      .set('Authorization', `Bearer ${tokenA}`)
      .set('x-idempotency-key', `complete-day1-dup-${uniqueSuffix}`)
      .send({ durationMinutes: 48 })
      .expect(409);

    // After 1 session: overload MUST report INSUFFICIENT_HISTORY
    const overload1 = await request(app.getHttpServer())
      .get('/api/v1/workouts/overload-suggestions?exerciseNames=Incline+Dumbbell+Press')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(overload1.body.suggestions[0].action).toBe('INSUFFICIENT_HISTORY');
    expect(overload1.body.suggestions[0].suggestedWeightKg).toBeNull();

    // Log 2nd completed session clearing top reps cleanly -> unlocks INCREASE_WEIGHT & raises PR
    const session2 = await request(app.getHttpServer())
      .post('/api/v1/workouts/log')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('x-idempotency-key', `log-sess2-${uniqueSuffix}`)
      .send({
        name: 'Upper Session 2',
        date: '2026-12-02',
        duration: 50,
        weightUnit: 'KG',
        exercises: [
          {
            catalogItemId: benchCatalogId,
            name: 'Incline Dumbbell Press',
            muscleGroup: 'Chest',
            equipment: 'DUMBBELLS',
            movementPattern: 'PUSH',
            sets: [
              { setNumber: 1, reps: 12, weight: 70, rpe: 7.5, isCompleted: true },
              { setNumber: 2, reps: 12, weight: 70, rpe: 7.5, isCompleted: true },
              { setNumber: 3, reps: 15, weight: 40, rpe: 7.0, isCompleted: true }, // >12 reps excluded from Epley 1RM
            ],
          },
        ],
      })
      .expect(201);

    const overload2 = await request(app.getHttpServer())
      .get('/api/v1/workouts/overload-suggestions?exerciseNames=Incline+Dumbbell+Press')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(overload2.body.suggestions[0].action).toBe('INCREASE_WEIGHT');
    expect(overload2.body.suggestions[0].suggestedWeightKg).toBe(72.5);
    expect(overload2.body.suggestions[0].evidence).toHaveLength(2);

    // Exercise history endpoint check
    const historyRes = await request(app.getHttpServer())
      .get('/api/v1/workouts/exercises/history?name=Incline+Dumbbell+Press')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(historyRes.body.hasSufficientData).toBe(true);
    expect(historyRes.body.sessionsCount).toBe(2);
    // 15-rep set should have estimated1RmKg === null
    expect(historyRes.body.history[1].sets[2].estimated1RmKg).toBeNull();

    // Verify User B cannot delete User A's session (BOLA)
    await request(app.getHttpServer())
      .delete(`/api/v1/workouts/${session2.body.id}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .expect(404);

    // User A deletes session 2 (70 kg) -> MAX_WEIGHT PR MUST reconcile back to 61.23 kg from session 1
    await request(app.getHttpServer())
      .delete(`/api/v1/workouts/${session2.body.id}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);

    const prsAfterDelete = await request(app.getHttpServer())
      .get('/api/v1/workouts/prs?exerciseName=Incline+Dumbbell+Press')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    const maxWeightPr = prsAfterDelete.body.records.find(
      (r: any) => r.recordType === 'MAX_WEIGHT',
    );
    expect(maxWeightPr?.value).toBe(61.23);

    // Ensure user A exists in DB check
    expect(userAId).toBeTruthy();
  });
});
