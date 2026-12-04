import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request = require('supertest');
import { AppModule } from '../src/app.module';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Phase 1 Onboarding, Profile, Goals & Security (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const ts = Date.now();
  const emailA = `phase1_e2e_a_${ts}@example.com`;
  const emailB = `phase1_e2e_b_${ts}@example.com`;
  const password = 'StrongPassword!2026';

  let tokenA = '';
  let refreshA = '';
  let userIdA = '';
  let tokenB = '';
  let refreshB = '';

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalFilters(new HttpExceptionFilter());
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();

    prisma = app.get<PrismaService>(PrismaService);
  });

  afterAll(async () => {
    await prisma.user.deleteMany({
      where: { email: { in: [emailA, emailB] } },
    });
    await app.close();
  });

  it('G1: rejects unauthenticated /api/v1/users/me/* requests with 401', async () => {
    await request(app.getHttpServer()).get('/api/v1/users/me/profile').expect(401);
    await request(app.getHttpServer()).post('/api/v1/users/me/onboarding').send({}).expect(401);
    await request(app.getHttpServer()).put('/api/v1/users/me/goals').send({}).expect(401);
  });

  it('registers two distinct users and pins HS256 / rejects alg:none JWTs (G7)', async () => {
    const chalA = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ name: 'Phase1 User A', email: emailA, password })
      .expect(201);
    const resA = await request(app.getHttpServer())
      .post('/api/v1/auth/verify-challenge')
      .send({
        challengeId: chalA.body.data.challengeId,
        code: chalA.body.data.devPreviewCode,
      })
      .expect(200);
    tokenA = resA.body.data.accessToken;
    refreshA = resA.body.data.refreshToken;
    userIdA = resA.body.data.user.id;

    const chalB = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ name: 'Phase1 User B', email: emailB, password })
      .expect(201);
    const resB = await request(app.getHttpServer())
      .post('/api/v1/auth/verify-challenge')
      .send({
        challengeId: chalB.body.data.challengeId,
        code: chalB.body.data.devPreviewCode,
      })
      .expect(200);
    tokenB = resB.body.data.accessToken;
    refreshB = resB.body.data.refreshToken;

    const headerB64 = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
    const payloadB64 = Buffer.from(JSON.stringify({ sub: userIdA, email: emailA })).toString('base64url');
    const forgedJwt = `${headerB64}.${payloadB64}.`;
    await request(app.getHttpServer())
      .get('/api/v1/users/me/profile')
      .set('Authorization', `Bearer ${forgedJwt}`)
      .expect(401);
  });

  it('G2 & G3: blocks privilege mass assignment and prevents cross-user logout token revocation', async () => {
    await request(app.getHttpServer())
      .put('/api/v1/users/me/profile')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ role: 'ADMIN', planTier: 'PRO' })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ refreshToken: refreshB })
      .expect(204);

    const refResB = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: refreshB })
      .expect(200);
    tokenB = refResB.body.data.accessToken;
    refreshB = refResB.body.data.refreshToken;
  });

  it('completes onboarding transactionally, replays idempotency key, syncs NutritionGoal, and preserves custom pace', async () => {
    const idempotencyKey = `e2e-idem-${ts}`;
    const payload = {
      age: 29,
      sex: 'MALE',
      heightCm: 178,
      currentWeightKg: 84,
      targetWeightKg: 76,
      activityLevel: 'MODERATELY_ACTIVE',
      experienceLevel: 'INTERMEDIATE',
      trainingEnvironment: 'GYM',
      availableEquipment: ['barbell', 'dumbbells'],
      dietaryPreferences: ['high_protein'],
      allergies: ['peanuts'],
      regionalCuisine: 'South Indian',
      sleepTargetHours: 7.5,
      wakeTime: '06:30',
      bedTime: '22:30',
      weightUnit: 'KG',
      lengthUnit: 'CM',
      themePreference: 'DARK',
      aiCoachTone: 'DIRECT',
      goalType: 'FAT_LOSS',
      targetRateKgPerWeek: -0.75,
      waistCm: 88,
      neckCm: 39,
      estimationMethod: 'NAVY_TAPE',
    };

    const ob1 = await request(app.getHttpServer())
      .post('/api/v1/users/me/onboarding')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('x-idempotency-key', idempotencyKey)
      .send(payload)
      .expect(201);

    expect(ob1.body.activeGoal.targetCalories).toBeGreaterThanOrEqual(1500);
    expect(ob1.body.nutritionGoal.calories).toBe(ob1.body.activeGoal.targetCalories);
    expect(ob1.body.latestMeasurement.estimationMethod).toBe('NAVY_TAPE');
    expect(ob1.body.latestMeasurement.estimatedBodyFatPct).toBeGreaterThan(5);

    const obReplay = await request(app.getHttpServer())
      .post('/api/v1/users/me/onboarding')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('x-idempotency-key', idempotencyKey)
      .send(payload)
      .expect(201);
    expect(obReplay.body.activeGoal.id).toBe(ob1.body.activeGoal.id);

    const dailyNutrition = await request(app.getHttpServer())
      .get('/api/v1/nutrition/daily?date=2026-12-02')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(dailyNutrition.body.goals.calories).toBe(ob1.body.activeGoal.targetCalories);

    const recalc = await request(app.getHttpServer())
      .put('/api/v1/users/me/goals')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ recalculate: true })
      .expect(200);
    expect(recalc.body.activeGoal.targetRateKgPerWeek).toBe(-0.75);

    const profB = await request(app.getHttpServer())
      .get('/api/v1/users/me/profile')
      .set('Authorization', `Bearer ${tokenB}`)
      .expect(200);
    expect(profB.body.onboardingCompleted).toBe(false);
    expect(profB.body.profile).toBeNull();
  });

  it('G4 & G5: enforces safe calorie floors and supports optional null sex', async () => {
    await request(app.getHttpServer())
      .put('/api/v1/users/me/goals')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ targetCalories: 900 })
      .expect(400);

    const resB = await request(app.getHttpServer())
      .post('/api/v1/users/me/onboarding')
      .set('Authorization', `Bearer ${tokenB}`)
      .set('x-idempotency-key', `e2e-nullsex-${ts}`)
      .send({
        age: 26,
        sex: null,
        heightCm: 170,
        currentWeightKg: 68,
        targetWeightKg: 64,
        activityLevel: 'LIGHTLY_ACTIVE',
        experienceLevel: 'BEGINNER',
        trainingEnvironment: 'HOME',
        availableEquipment: ['dumbbells'],
        dietaryPreferences: ['vegetarian'],
        allergies: [],
        regionalCuisine: null,
        sleepTargetHours: 8,
        wakeTime: '07:00',
        bedTime: '23:00',
        weightUnit: 'KG',
        lengthUnit: 'CM',
        goalType: 'RECOMP',
        targetRateKgPerWeek: 0,
      });
    if (resB.status !== 201) {
      throw new Error(`Expected 201 for null sex onboarding, got ${resB.status}: ${JSON.stringify(resB.body)}`);
    }
    expect(resB.body.activeGoal.targetCalories).toBeGreaterThanOrEqual(1350);
  });

  it('G7: enforces ThrottlerGuard rate limit (429) on /api/v1/auth/login burst', async () => {
    let saw429 = false;
    for (let i = 0; i < 12; i++) {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: emailA, password: 'WrongPassword!' });
      if (res.status === 429) {
        saw429 = true;
        break;
      }
    }
    expect(saw429).toBe(true);
    expect(refreshA).toBeTruthy();
  }, 15000);
});
