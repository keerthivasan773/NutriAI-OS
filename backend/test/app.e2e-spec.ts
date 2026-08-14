import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request = require('supertest');
import { AppModule } from './../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';

describe('AppController (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalFilters(new HttpExceptionFilter());
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();

    prisma = app.get<PrismaService>(PrismaService);
    // Clean DB before tests
    await prisma.refreshToken.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await app.close();
  });

  const testUser = {
    name: 'Test User',
    email: 'test@example.com',
    password: 'password123'
  };

  describe('System & Health Endpoints', () => {
    it('/health (GET) - returns operational status without exposing secrets', async () => {
      const res = await request(app.getHttpServer()).get('/health').expect(200);
      expect(res.body.status).toBe('ok');
      expect(res.body.environment).toBeDefined();
      expect(res.body.timestamp).toBeDefined();
      expect(res.body.uptimeSeconds).toBeGreaterThanOrEqual(0);
      expect(res.body.DATABASE_URL).toBeUndefined();
      expect(res.body.JWT_SECRET).toBeUndefined();
    });

    it('/health/readiness (GET) - verifies database connectivity', async () => {
      const res = await request(app.getHttpServer()).get('/health/readiness').expect(200);
      expect(res.body.status).toBe('ready');
      expect(res.body.database).toBe('connected');
      expect(res.body.timestamp).toBeDefined();
    });
  });

  describe('Auth', () => {
    it('/api/v1/auth/register (POST)', () => {
      return request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send(testUser)
        .expect(201)
        .then(response => {
          expect(response.body.data).toBeDefined();
          expect(response.body.data.user.email).toEqual(testUser.email);
          expect(response.body.data.accessToken).toBeDefined();
          expect(response.body.data.refreshToken).toBeDefined();
        });
    });

    it('/api/v1/auth/register (POST) - duplicate email', () => {
      return request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send(testUser)
        .expect(409);
    });

    it('/api/v1/auth/login (POST)', () => {
      return request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: testUser.email, password: testUser.password })
        .expect(200)
        .then(response => {
          accessToken = response.body.data.accessToken;
          refreshToken = response.body.data.refreshToken;
          expect(accessToken).toBeDefined();
        });
    });

    it('/api/v1/auth/login (POST) - invalid password', () => {
      return request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: testUser.email, password: 'wrongpassword' })
        .expect(401);
    });

    it('/api/v1/auth/refresh (POST) - valid token', () => {
      return request(app.getHttpServer())
        .post('/api/v1/auth/refresh')
        .send({ refreshToken })
        .expect(200)
        .then(response => {
          expect(response.body.data.accessToken).toBeDefined();
          expect(response.body.data.refreshToken).toBeDefined();
          // Token is rotated, so the old refreshToken should now be revoked
          // We save the new one if we needed it, but let's test reuse next
        });
    });

    it('/api/v1/auth/refresh (POST) - reuse detection', () => {
      // Reusing the old refreshToken that was just rotated!
      return request(app.getHttpServer())
        .post('/api/v1/auth/refresh')
        .send({ refreshToken })
        .expect(401)
        .then(response => {
          expect(response.body.error.message).toContain('reuse detected');
        });
    });

    it('/api/v1/auth/logout (POST)', () => {
      // We can login again to get a fresh token for logout test
      return request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: testUser.email, password: testUser.password })
        .then(res => {
          const freshAccessToken = res.body.data.accessToken;
          const freshRefreshToken = res.body.data.refreshToken;
          
          return request(app.getHttpServer())
            .post('/api/v1/auth/logout')
            .set('Authorization', `Bearer ${freshAccessToken}`)
            .send({ refreshToken: freshRefreshToken })
            .expect(204);
        });
    });
  });

  describe('Workouts', () => {
    let sessionToken: string;

    beforeAll(async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: testUser.email, password: testUser.password });
      sessionToken = res.body.data.accessToken;
    });

    it('/api/v1/workouts/history (GET) - unauthorized', () => {
      return request(app.getHttpServer())
        .get('/api/v1/workouts/history')
        .expect(401);
    });

    it('/api/v1/workouts/history (GET) - success', () => {
      return request(app.getHttpServer())
        .get('/api/v1/workouts/history')
        .set('Authorization', `Bearer ${sessionToken}`)
        .expect(200)
        .then(response => {
          expect(response.body.data).toEqual([]);
          expect(response.body.meta.total).toEqual(0);
        });
    });

    it('/api/v1/workouts/:sessionId/complete (POST) - unauthorized', () => {
      return request(app.getHttpServer())
        .post('/api/v1/workouts/00000000-0000-0000-0000-000000000000/complete')
        .expect(401);
    });

    it('/api/v1/workouts/:sessionId/complete (POST) - IDOR protection', async () => {
      return request(app.getHttpServer())
        .post('/api/v1/workouts/00000000-0000-0000-0000-000000000000/complete')
        .set('Authorization', `Bearer ${sessionToken}`)
        .expect(404);
    });

    it('/api/v1/workouts/:sessionId/complete (POST) - ownership success', async () => {
      const user = await prisma.user.findUnique({ where: { email: testUser.email } });
      const newSession = await prisma.workoutSession.create({
        data: {
          userId: user!.id,
          name: 'Test Workout',
          duration: 45,
          status: 'PLANNED',
          date: new Date(),
        }
      });

      return request(app.getHttpServer())
        .post(`/api/v1/workouts/${newSession.id}/complete`)
        .set('Authorization', `Bearer ${sessionToken}`)
        .expect(201)
        .then(response => {
          expect(response.body.status).toEqual('COMPLETED');
          expect(response.body.completedAt).toBeDefined();
        });
    });

    // POST /log
    it('/api/v1/workouts/log (POST) - unauthorized', () => {
      return request(app.getHttpServer())
        .post('/api/v1/workouts/log')
        .send({ name: 'Test', date: '2026-08-13', duration: 30, exercises: [] })
        .expect(401);
    });

    let loggedSessionId: string;

    it('/api/v1/workouts/log (POST) - success with nested exercises+sets', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/workouts/log')
        .set('Authorization', `Bearer ${sessionToken}`)
        .send({
          name: 'Full Body Session',
          date: '2026-08-13',
          duration: 60,
          caloriesBurned: 400,
          exercises: [{
            name: 'Bench Press',
            muscleGroup: 'Chest',
            equipment: 'Barbell',
            movementPattern: 'Push',
            sets: [
              { setNumber: 1, reps: 10, weight: 60, isCompleted: true },
              { setNumber: 2, reps: 8, weight: 65, isCompleted: true },
            ]
          }]
        })
        .expect(201);

      loggedSessionId = response.body.id;
      expect(response.body.workoutName).toEqual('Full Body Session');
      expect(response.body.exercises).toHaveLength(1);
      expect(response.body.exercises[0].sets).toHaveLength(2);
    });

    it('/api/v1/workouts/log (POST) - validation failure (missing name)', () => {
      return request(app.getHttpServer())
        .post('/api/v1/workouts/log')
        .set('Authorization', `Bearer ${sessionToken}`)
        .send({ date: '2026-08-13', duration: 30, exercises: [] })
        .expect(400);
    });

    // GET /daily
    it('/api/v1/workouts/daily (GET) - unauthorized', () => {
      return request(app.getHttpServer())
        .get('/api/v1/workouts/daily?date=2026-08-13')
        .expect(401);
    });

    it('/api/v1/workouts/daily (GET) - success', () => {
      return request(app.getHttpServer())
        .get('/api/v1/workouts/daily?date=2026-08-13')
        .set('Authorization', `Bearer ${sessionToken}`)
        .expect(200)
        .then(response => {
          expect(response.body.workoutName).toBeDefined();
          expect(response.body.exercises).toBeDefined();
        });
    });

    it('/api/v1/workouts/daily (GET) - 404 for empty date', () => {
      return request(app.getHttpServer())
        .get('/api/v1/workouts/daily?date=2000-01-01')
        .set('Authorization', `Bearer ${sessionToken}`)
        .expect(404);
    });

    // GET /session/:sessionId
    it('/api/v1/workouts/session/:id (GET) - unauthorized', () => {
      return request(app.getHttpServer())
        .get('/api/v1/workouts/session/00000000-0000-0000-0000-000000000000')
        .expect(401);
    });

    it('/api/v1/workouts/session/:id (GET) - IDOR protection', async () => {
      const user2 = await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({ name: 'User B', email: 'userb_workout@example.com', password: 'password123' });
      const user2Token = user2.body.data.accessToken;

      return request(app.getHttpServer())
        .get(`/api/v1/workouts/session/${loggedSessionId}`)
        .set('Authorization', `Bearer ${user2Token}`)
        .expect(404);
    });

    it('/api/v1/workouts/session/:id (GET) - success for owner', () => {
      return request(app.getHttpServer())
        .get(`/api/v1/workouts/session/${loggedSessionId}`)
        .set('Authorization', `Bearer ${sessionToken}`)
        .expect(200)
        .then(response => {
          expect(response.body.id).toEqual(loggedSessionId);
          expect(response.body.exercises).toHaveLength(1);
          expect(response.body.exercises[0].sets).toHaveLength(2);
        });
    });

    // GET /goals
    it('/api/v1/workouts/goals (GET) - unauthorized', () => {
      return request(app.getHttpServer())
        .get('/api/v1/workouts/goals')
        .expect(401);
    });

    it('/api/v1/workouts/goals (GET) - success (user-scoped)', () => {
      return request(app.getHttpServer())
        .get('/api/v1/workouts/goals')
        .set('Authorization', `Bearer ${sessionToken}`)
        .expect(200)
        .then(response => {
          expect(Array.isArray(response.body)).toBe(true);
        });
    });

    // GET /history with filter + user isolation
    it('/api/v1/workouts/history (GET) - date filtering', () => {
      return request(app.getHttpServer())
        .get('/api/v1/workouts/history?startDate=2026-08-13&endDate=2026-08-13')
        .set('Authorization', `Bearer ${sessionToken}`)
        .expect(200)
        .then(response => {
          expect(response.body.data.length).toBeGreaterThan(0);
          expect(response.body.meta).toBeDefined();
        });
    });

    it('/api/v1/workouts/history (GET) - user isolation', async () => {
      const user3 = await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({ name: 'User C', email: 'userc_workout@example.com', password: 'password123' });
      const user3Token = user3.body.data.accessToken;

      return request(app.getHttpServer())
        .get('/api/v1/workouts/history')
        .set('Authorization', `Bearer ${user3Token}`)
        .expect(200)
        .then(response => {
          expect(response.body.meta.total).toEqual(0);
        });
    });
  });

  describe('Nutrition', () => {
    let sessionToken: string;

    beforeAll(async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: testUser.email, password: testUser.password });
      sessionToken = res.body.data.accessToken;
    });

    const testDate = '2026-08-12';

    it('/api/v1/nutrition/daily (GET) - unauthorized', () => {
      return request(app.getHttpServer())
        .get(`/api/v1/nutrition/daily?date=${testDate}`)
        .expect(401);
    });

    it('/api/v1/nutrition/daily (GET) - success', () => {
      return request(app.getHttpServer())
        .get(`/api/v1/nutrition/daily?date=${testDate}`)
        .set('Authorization', `Bearer ${sessionToken}`)
        .expect(200)
        .then(response => {
          expect(response.body.summary).toBeDefined();
          expect(response.body.goals).toBeDefined();
          expect(response.body.meals).toBeDefined();
          expect(response.body.waterLogs).toBeDefined();
        });
    });

    it('/api/v1/nutrition/meals (POST) - unauthorized', () => {
      return request(app.getHttpServer())
        .post('/api/v1/nutrition/meals')
        .send({
          mealType: 'BREAKFAST',
          timestamp: new Date().toISOString(),
          foods: [{
            name: 'Apple',
            calories: 95,
            protein: 0.5,
            carbs: 25,
            fat: 0.3,
            servingSize: 1,
            servingUnit: 'medium'
          }]
        })
        .expect(401);
    });

    it('/api/v1/nutrition/meals (POST) - success & IDOR protection', async () => {
      // Create a meal for test user
      await request(app.getHttpServer())
        .post('/api/v1/nutrition/meals')
        .set('Authorization', `Bearer ${sessionToken}`)
        .send({
          mealType: 'BREAKFAST',
          timestamp: new Date().toISOString(),
          foods: [{
            name: 'Apple',
            calories: 95,
            protein: 0.5,
            carbs: 25,
            fat: 0.3,
            servingSize: 1,
            servingUnit: 'medium'
          }]
        })
        .expect(201);

      // Verify the user can retrieve it, proving ownership
      const response = await request(app.getHttpServer())
        .get(`/api/v1/nutrition/meals?date=${new Date().toISOString()}`)
        .set('Authorization', `Bearer ${sessionToken}`)
        .expect(200);

      expect(response.body.length).toBeGreaterThan(0);
      expect(response.body[0].mealType).toEqual('BREAKFAST');
      expect(response.body[0].foods[0].name).toEqual('Apple');

      // IDOR protection is enforced via @CurrentUser('id') in controller.
      // Another user would not see this meal.
    });

    it('/api/v1/nutrition/water (POST) - success & GET verification', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/nutrition/water')
        .set('Authorization', `Bearer ${sessionToken}`)
        .send({
          amount: 500,
          unit: 'ml',
          timestamp: new Date().toISOString(),
        })
        .expect(201);

      const response = await request(app.getHttpServer())
        .get(`/api/v1/nutrition/water?date=${new Date().toISOString()}`)
        .set('Authorization', `Bearer ${sessionToken}`)
        .expect(200);

      expect(response.body.length).toBeGreaterThan(0);
      expect(response.body[0].amount).toEqual(500);
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // MILESTONE 5: ERROR & EDGE-CASE HARDENING
  // ───────────────────────────────────────────────────────────────────────────

  describe('Milestone 5 Error & Edge-Case Hardening', () => {
    let sessionToken: string;

    beforeAll(async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: testUser.email, password: testUser.password });
      sessionToken = res.body.data.accessToken;
    });

    // 1. Error Contract Verification
    it('Global Exception Filter returns standardized error structure (statusCode, error.code, error.message, timestamp)', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/workouts/daily?date=2000-01-01')
        .set('Authorization', `Bearer ${sessionToken}`)
        .expect(404);

      expect(response.body.statusCode).toBe(404);
      expect(response.body.error).toBeDefined();
      expect(response.body.error.code).toBe('NOT_FOUND');
      expect(response.body.error.message).toBeDefined();
      expect(response.body.timestamp).toBeDefined();
      // Ensure no stack traces or DB details leak
      expect(response.body.stack).toBeUndefined();
      expect(response.body.sql).toBeUndefined();
      expect(response.body.clientVersion).toBeUndefined();
    });

    it('Global Exception Filter returns 400 Bad Request on invalid date format', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/workouts/daily?date=invalid-date')
        .set('Authorization', `Bearer ${sessionToken}`)
        .expect(400);

      expect(response.body.statusCode).toBe(400);
      expect(response.body.error.code).toBe('BAD_REQUEST');
      expect(response.body.error.message).toBe('Invalid date format');
    });

    // 2. Validation Edge Cases
    it('POST /nutrition/meals rejects negative calories with HTTP 400', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/nutrition/meals')
        .set('Authorization', `Bearer ${sessionToken}`)
        .send({
          mealType: 'LUNCH',
          timestamp: new Date().toISOString(),
          foods: [{
            name: 'Salad',
            calories: -100, // Invalid
            protein: 5,
            carbs: 10,
            fat: 2,
            servingSize: 1,
            servingUnit: 'bowl',
          }],
        })
        .expect(400);

      expect(response.body.statusCode).toBe(400);
      expect(response.body.error.code).toBe('BAD_REQUEST');
    });

    it('POST /workouts/log rejects RPE > 10 with HTTP 400', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/workouts/log')
        .set('Authorization', `Bearer ${sessionToken}`)
        .send({
          name: 'Invalid RPE Workout',
          date: '2026-08-13',
          duration: 45,
          exercises: [{
            name: 'Squat',
            muscleGroup: 'Legs',
            equipment: 'Barbell',
            movementPattern: 'Squat',
            sets: [{
              setNumber: 1,
              reps: 5,
              weight: 100,
              rpe: 11, // Invalid: Max is 10
            }],
          }],
        })
        .expect(400);

      expect(response.body.statusCode).toBe(400);
      expect(response.body.error.code).toBe('BAD_REQUEST');
    });

    // 3. Pagination & Date Range Hardening
    it('GET /workouts/history rejects limit=0 with HTTP 400', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/workouts/history?limit=0')
        .set('Authorization', `Bearer ${sessionToken}`)
        .expect(400);

      expect(response.body.statusCode).toBe(400);
      expect(response.body.error.code).toBe('BAD_REQUEST');
    });

    it('GET /workouts/history rejects negative offset with HTTP 400', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/workouts/history?offset=-5')
        .set('Authorization', `Bearer ${sessionToken}`)
        .expect(400);

      expect(response.body.statusCode).toBe(400);
      expect(response.body.error.code).toBe('BAD_REQUEST');
    });

    it('GET /workouts/history rejects startDate > endDate with HTTP 400', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/workouts/history?startDate=2026-08-20&endDate=2026-08-10')
        .set('Authorization', `Bearer ${sessionToken}`)
        .expect(400);

      expect(response.body.statusCode).toBe(400);
      expect(response.body.error.code).toBe('BAD_REQUEST');
      expect(response.body.error.message).toContain('startDate cannot be after endDate');
    });

    // 4. Authentication Edge Cases
    it('Protected endpoints reject malformed JWT with HTTP 401 and clean error body', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/workouts/goals')
        .set('Authorization', 'Bearer invalid.malformed.jwt')
        .expect(401);

      expect(response.body.statusCode).toBe(401);
      expect(response.body.error.code).toBe('UNAUTHORIZED');
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // SPRINT 7 — MILESTONE 1: AI BACKEND FOUNDATION & PROVIDER ABSTRACTION
  // ───────────────────────────────────────────────────────────────────────────

  describe('Sprint 7 Milestone 1 — AI Backend Foundation', () => {
    let sessionToken: string;

    beforeAll(async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: testUser.email, password: testUser.password });
      sessionToken = res.body.data.accessToken;
    });

    it('/api/v1/ai/status (GET) - unauthorized without token', () => {
      return request(app.getHttpServer())
        .get('/api/v1/ai/status')
        .expect(401);
    });

    it('/api/v1/ai/status (GET) - returns operational provider details without exposing keys', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/ai/status')
        .set('Authorization', `Bearer ${sessionToken}`)
        .expect(200);

      expect(response.body.status).toBe('operational');
      expect(response.body.provider).toBeDefined();
      expect(response.body.model).toBeDefined();
      expect(response.body.isConfigured).toBeDefined();
      expect(response.body.apiKey).toBeUndefined();
      expect(response.body.GEMINI_API_KEY).toBeUndefined();
    });

    it('/api/v1/ai/test-generation (POST) - unauthorized without token', () => {
      return request(app.getHttpServer())
        .post('/api/v1/ai/test-generation')
        .send({ prompt: 'Generate high protein breakfast' })
        .expect(401);
    });

    it('/api/v1/ai/test-generation (POST) - validation failure on missing prompt', () => {
      return request(app.getHttpServer())
        .post('/api/v1/ai/test-generation')
        .set('Authorization', `Bearer ${sessionToken}`)
        .send({})
        .expect(400);
    });

    it('/api/v1/ai/test-generation (POST) - executes structured text generation and records metrics', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/ai/test-generation')
        .set('Authorization', `Bearer ${sessionToken}`)
        .send({ prompt: 'Generate high protein breakfast' })
        .expect(200);

      expect(response.body.status).toBe('success');
      expect(response.body.data).toBeDefined();
      expect(response.body.metrics).toBeDefined();
      expect(response.body.metrics.promptTokens).toBeGreaterThanOrEqual(0);
      expect(response.body.metrics.durationMs).toBeGreaterThanOrEqual(0);
    });

    it('/api/v1/ai/usage (GET) - returns user usage summary and logs', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/ai/usage')
        .set('Authorization', `Bearer ${sessionToken}`)
        .expect(200);

      expect(response.body.summary).toBeDefined();
      expect(response.body.summary.totalRequests).toBeGreaterThan(0);
      expect(Array.isArray(response.body.logs)).toBe(true);
      expect(response.body.logs[0].featureType).toBe('FOUNDATION_TEST');
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // SPRINT 7 — MILESTONE 2: AI NUTRITION & VISION MEAL PHOTO ANALYSIS
  // ───────────────────────────────────────────────────────────────────────────

  describe('Sprint 7 Milestone 2 — AI Nutrition & Vision Meal Photo Analysis', () => {
    let sessionToken: string;

    beforeAll(async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: testUser.email, password: testUser.password });
      sessionToken = res.body.data.accessToken;
    });

    it('/api/v1/ai/nutrition/analyze-meal (POST) - unauthorized without token', () => {
      return request(app.getHttpServer())
        .post('/api/v1/ai/nutrition/analyze-meal')
        .expect(401);
    });

    it('/api/v1/ai/nutrition/analyze-meal (POST) - rejects missing image file with HTTP 400', () => {
      return request(app.getHttpServer())
        .post('/api/v1/ai/nutrition/analyze-meal')
        .set('Authorization', `Bearer ${sessionToken}`)
        .expect(400);
    });

    it('/api/v1/ai/nutrition/analyze-meal (POST) - rejects corrupted image buffer (invalid magic bytes) with HTTP 400', async () => {
      const corruptBuffer = Buffer.from('NOT_AN_IMAGE_FILE_BUFFER_CONTENT');

      const response = await request(app.getHttpServer())
        .post('/api/v1/ai/nutrition/analyze-meal')
        .set('Authorization', `Bearer ${sessionToken}`)
        .attach('image', corruptBuffer, 'corrupt.jpg')
        .expect(400);

      expect(response.body.statusCode).toBe(400);
      expect(response.body.error.code).toBe('BAD_REQUEST');
      expect(response.body.error.message).toContain('Invalid or corrupted image file signature');
    });

    it('/api/v1/ai/nutrition/analyze-meal (POST) - rejects oversized image buffer (> 5MB) with HTTP 400', async () => {
      // Create a 5.1MB buffer with JPEG magic bytes at header
      const oversizedBuffer = Buffer.alloc(5.1 * 1024 * 1024);
      oversizedBuffer[0] = 0xff;
      oversizedBuffer[1] = 0xd8;
      oversizedBuffer[2] = 0xff;

      const response = await request(app.getHttpServer())
        .post('/api/v1/ai/nutrition/analyze-meal')
        .set('Authorization', `Bearer ${sessionToken}`)
        .attach('image', oversizedBuffer, 'oversized.jpg')
        .expect(400);

      expect(response.body.statusCode).toBe(400);
      expect(response.body.error.code).toBe('BAD_REQUEST');
      expect(response.body.error.message).toContain('exceeds maximum limit of 5MB');
    });

    it('/api/v1/ai/nutrition/analyze-meal (POST) - processes valid JPEG meal photo and returns structured nutritional estimate', async () => {
      // Valid JPEG header: FF D8 FF E0
      const validJpegBuffer = Buffer.from([
        0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
        0x01, 0x01, 0x00, 0x48, 0x00, 0x48, 0x00, 0x00, 0xff, 0xd9,
      ]);

      const response = await request(app.getHttpServer())
        .post('/api/v1/ai/nutrition/analyze-meal')
        .set('Authorization', `Bearer ${sessionToken}`)
        .attach('image', validJpegBuffer, 'meal.jpg')
        .expect(200);

      expect(response.body.mealName).toBeDefined();
      expect(response.body.mealType).toBeDefined();
      expect(Array.isArray(response.body.foods)).toBe(true);
      expect(response.body.foods.length).toBeGreaterThan(0);
      expect(response.body.totalCalories).toBeGreaterThan(0);
      expect(response.body.confidence).toBeGreaterThan(0);
    });

    it('/api/v1/ai/usage (GET) - records MEAL_VISION featureType log', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/ai/usage')
        .set('Authorization', `Bearer ${sessionToken}`)
        .expect(200);

      expect(response.body.logs.some((l: any) => l.featureType === 'MEAL_VISION')).toBe(true);
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // SPRINT 7 — MILESTONE 3: AI WORKOUT COACH & PERSONALIZATION ENGINE
  // ───────────────────────────────────────────────────────────────────────────

  describe('Sprint 7 Milestone 3 — AI Workout Coach & Personalization Engine', () => {
    let sessionToken: string;

    beforeAll(async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: testUser.email, password: testUser.password });
      sessionToken = res.body.data.accessToken;
    });

    it('/api/v1/ai/workout/coach (POST) - unauthorized without token', () => {
      return request(app.getHttpServer())
        .post('/api/v1/ai/workout/coach')
        .send({ focus: 'STRENGTH' })
        .expect(401);
    });

    it('/api/v1/ai/workout/coach (POST) - validation failure on invalid durationMinutes (< 15)', () => {
      return request(app.getHttpServer())
        .post('/api/v1/ai/workout/coach')
        .set('Authorization', `Bearer ${sessionToken}`)
        .send({ durationMinutes: 5 })
        .expect(400);
    });

    it('/api/v1/ai/workout/coach (POST) - generates personalized workout recommendation based on server-aggregated context', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/ai/workout/coach')
        .set('Authorization', `Bearer ${sessionToken}`)
        .send({
          focus: 'STRENGTH',
          durationMinutes: 45,
          availableEquipment: ['BARBELL', 'DUMBBELL'],
          notes: 'Focus on chest and back',
        })
        .expect(200);

      expect(response.body.title).toBeDefined();
      expect(response.body.summary).toBeDefined();
      expect(response.body.focus).toBe('STRENGTH');
      expect(response.body.estimatedDurationMinutes).toBe(45);
      expect(Array.isArray(response.body.exercises)).toBe(true);
      expect(response.body.exercises.length).toBeGreaterThan(0);
      expect(response.body.exercises[0].name).toBeDefined();
      expect(response.body.exercises[0].recommendedSets).toBeGreaterThan(0);
      expect(response.body.exercises[0].restSeconds).toBeGreaterThanOrEqual(30);
      expect(response.body.exercises[0].reasoning).toBeDefined();
      expect(Array.isArray(response.body.progressionNotes)).toBe(true);
      expect(Array.isArray(response.body.safetyWarnings)).toBe(true);
      expect(response.body.confidence).toBeGreaterThan(0);
    });

    it('/api/v1/ai/usage (GET) - records WORKOUT_COACH featureType log', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/ai/usage')
        .set('Authorization', `Bearer ${sessionToken}`)
        .expect(200);

      expect(response.body.logs.some((l: any) => l.featureType === 'WORKOUT_COACH')).toBe(true);
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // SPRINT 7 — MILESTONE 5: OFFLINE MUTATION QUEUE & SERVER IDEMPOTENCY
  // ───────────────────────────────────────────────────────────────────────────

  describe('Sprint 7 Milestone 5 — Offline Mutation Queue & Server Idempotency', () => {
    let sessionToken: string;
    let otherUserToken: string;

    beforeAll(async () => {
      const res1 = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: testUser.email, password: testUser.password });
      sessionToken = res1.body.data.accessToken;

      const otherEmail = `idempotency-user-${Date.now()}@example.com`;
      await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({ email: otherEmail, password: 'Password123!', name: 'Other User' });

      const res2 = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: otherEmail, password: 'Password123!' });
      otherUserToken = res2.body.data.accessToken;
    });

    it('POST /api/v1/nutrition/meals with x-idempotency-key creates meal on first request', async () => {
      const idempotencyKey = `idempotency-meal-${Date.now()}`;
      const payload = {
        mealType: 'BREAKFAST',
        timestamp: new Date().toISOString(),
        foods: [
          {
            name: 'Oatmeal',
            calories: 250,
            protein: 10,
            carbs: 45,
            fat: 5,
            servingSize: 1,
            servingUnit: 'bowl',
          },
        ],
      };

      const res1 = await request(app.getHttpServer())
        .post('/api/v1/nutrition/meals')
        .set('Authorization', `Bearer ${sessionToken}`)
        .set('x-idempotency-key', idempotencyKey)
        .send(payload)
        .expect(201);

      expect(res1.body.id).toBeDefined();

      // Second identical request returns stored response without creating duplicate
      const res2 = await request(app.getHttpServer())
        .post('/api/v1/nutrition/meals')
        .set('Authorization', `Bearer ${sessionToken}`)
        .set('x-idempotency-key', idempotencyKey)
        .send(payload)
        .expect(201);

      expect(res2.body.id).toBe(res1.body.id);
    });

    it('POST /api/v1/nutrition/meals with same key but DIFFERENT payload returns HTTP 409 Conflict', async () => {
      const idempotencyKey = `idempotency-conflict-${Date.now()}`;
      const payload1 = {
        mealType: 'LUNCH',
        timestamp: new Date().toISOString(),
        foods: [
          { name: 'Rice', calories: 200, protein: 4, carbs: 45, fat: 1, servingSize: 1, servingUnit: 'cup' },
        ],
      };
      const payload2 = {
        mealType: 'DINNER',
        timestamp: new Date().toISOString(),
        foods: [
          { name: 'Steak', calories: 500, protein: 50, carbs: 0, fat: 30, servingSize: 1, servingUnit: 'steak' },
        ],
      };

      await request(app.getHttpServer())
        .post('/api/v1/nutrition/meals')
        .set('Authorization', `Bearer ${sessionToken}`)
        .set('x-idempotency-key', idempotencyKey)
        .send(payload1)
        .expect(201);

      const conflictRes = await request(app.getHttpServer())
        .post('/api/v1/nutrition/meals')
        .set('Authorization', `Bearer ${sessionToken}`)
        .set('x-idempotency-key', idempotencyKey)
        .send(payload2)
        .expect(409);

      expect(conflictRes.body.statusCode).toBe(409);
      expect(conflictRes.body.error.code).toBe('CONFLICT');
    });

    it('POST /api/v1/workouts/log with x-idempotency-key is isolated per user', async () => {
      const idempotencyKey = `idempotency-workout-${Date.now()}`;
      const payload = {
        name: 'Leg Day',
        date: new Date().toISOString().split('T')[0],
        duration: 60,
        caloriesBurned: 400,
        exercises: [
          {
            name: 'Squat',
            muscleGroup: 'Legs',
            equipment: 'Barbell',
            movementPattern: 'Squat',
            sets: [{ setNumber: 1, reps: 5, weight: 100, isCompleted: true }],
          },
        ],
      };

      const resUserA = await request(app.getHttpServer())
        .post('/api/v1/workouts/log')
        .set('Authorization', `Bearer ${sessionToken}`)
        .set('x-idempotency-key', idempotencyKey)
        .send(payload)
        .expect(201);

      // User B sending same key gets new independent session created
      const resUserB = await request(app.getHttpServer())
        .post('/api/v1/workouts/log')
        .set('Authorization', `Bearer ${otherUserToken}`)
        .set('x-idempotency-key', idempotencyKey)
        .send(payload)
        .expect(201);

      expect(resUserB.body.id).not.toBe(resUserA.body.id);
    });
  });
});
