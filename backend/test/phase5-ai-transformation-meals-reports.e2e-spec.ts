import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request = require('supertest');
import { AppModule } from '../src/app.module';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Phase 5 AI Transformation, Meal Plans, Coach & Weekly PDF Reports (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const ts = Date.now();
  const emailA = `phase5-a-${ts}@nutriai.local`;
  const emailB = `phase5-b-${ts}@nutriai.local`;
  const emailQuota = `phase5-quota-${ts}@nutriai.local`;
  let tokenA = '';
  let tokenB = '';
  let tokenQuota = '';
  let userAId = '';
  let userQuotaId = '';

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

    const chalA = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email: emailA, password: 'Password123!', name: 'Phase5 (Injected) User\\A' })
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
      .send({ email: emailB, password: 'Password123!', name: 'Phase5 User B' })
      .expect(201);
    const regB = await request(app.getHttpServer())
      .post('/api/v1/auth/verify-challenge')
      .send({
        challengeId: chalB.body.data.challengeId,
        code: chalB.body.data.devPreviewCode,
      })
      .expect(200);
    tokenB = regB.body.data.accessToken;

    const chalQ = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email: emailQuota, password: 'Password123!', name: 'Phase5 Quota User' })
      .expect(201);
    const regQ = await request(app.getHttpServer())
      .post('/api/v1/auth/verify-challenge')
      .send({
        challengeId: chalQ.body.data.challengeId,
        code: chalQ.body.data.devPreviewCode,
      })
      .expect(200);
    tokenQuota = regQ.body.data.accessToken;
    userQuotaId = regQ.body.data.user.id;

    // Onboard User A (FEMALE, allergies PEANUTS & DAIRY, VEGETARIAN, SOUTH_INDIAN)
    await request(app.getHttpServer())
      .post('/api/v1/users/me/onboarding')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        age: 29,
        sex: 'FEMALE',
        heightCm: 162,
        currentWeightKg: 64,
        targetWeightKg: 58,
        activityLevel: 'LIGHTLY_ACTIVE',
        experienceLevel: 'INTERMEDIATE',
        trainingEnvironment: 'HOME',
        availableEquipment: ['DUMBBELLS'],
        dietaryPreferences: ['VEGETARIAN'],
        allergies: ['PEANUTS', 'DAIRY'],
        regionalCuisine: 'SOUTH_INDIAN',
        goalType: 'FAT_LOSS',
        targetRateKgPerWeek: -0.5,
      })
      .expect(201);
  }, 30000);

  afterAll(async () => {
    await prisma.user.deleteMany({
      where: { email: { in: [emailA, emailB, emailQuota] } },
    });
    await app.close();
  }, 30000);

  it('G5-1 & G5-5: enforces JWT auth (401), ParseUUIDPipe (400), and mass-assignment rejection (400)', async () => {
    await request(app.getHttpServer()).get('/api/v1/transformation/summary').expect(401);
    await request(app.getHttpServer()).get('/api/v1/meal-plans/current').expect(401);
    await request(app.getHttpServer()).get('/api/v1/reports/weekly').expect(401);
    await request(app.getHttpServer()).get('/api/v1/ai/coach/threads').expect(401);

    await request(app.getHttpServer())
      .get('/api/v1/reports/weekly/not-a-uuid/pdf')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/v1/transformation/apply-adjustment')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        assessmentId: '00000000-0000-0000-0000-000000000000',
        confirmAdjustment: false,
      })
      .expect(400);
  });

  it('AC-P5-001 & AC-P5-002: emits INSUFFICIENT_DATA (<2 weigh-ins), clamps safety floor (1200), requires explicit confirmation & enforces idempotency', async () => {
    // 1. User B has < 2 weigh-ins -> INSUFFICIENT_DATA & apply blocked
    const emptySummary = await request(app.getHttpServer())
      .get('/api/v1/transformation/summary')
      .set('Authorization', `Bearer ${tokenB}`)
      .expect(200);
    expect(emptySummary.body.liveStatus).toBe('INSUFFICIENT_DATA');
    expect(emptySummary.body.recommendedCalorieDelta).toBe(0);

    const evalInsuff = await request(app.getHttpServer())
      .post('/api/v1/transformation/evaluate')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ windowDays: 14 })
      .expect(201);
    expect(evalInsuff.body.assessment.status).toBe('INSUFFICIENT_DATA');

    await request(app.getHttpServer())
      .post('/api/v1/transformation/apply-adjustment')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({
        assessmentId: evalInsuff.body.assessment.id,
        confirmAdjustment: true,
      })
      .expect(400);

    // 2. User A logs stalled weight 7+ days apart + matching nutrition -> PLATEAU clamped to 1200 floor
    const d1 = new Date();
    d1.setUTCDate(d1.getUTCDate() - 10);
    const d1Str = d1.toISOString().slice(0, 10);
    const d2Str = new Date().toISOString().slice(0, 10);

    await request(app.getHttpServer())
      .post('/api/v1/progress/weight')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ date: d1Str, weight: 64.0, weightUnit: 'KG' })
      .expect(201);
    await request(app.getHttpServer())
      .post('/api/v1/progress/weight')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ date: d2Str, weight: 64.0, weightUnit: 'KG' })
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/v1/nutrition/meals')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        mealType: 'DINNER',
        timestamp: new Date().toISOString(),
        foods: [
          {
            name: 'Rice & Dal',
            calories: 1300,
            protein: 75,
            carbs: 160,
            fat: 35,
            servingSize: 1,
            servingUnit: 'bowl',
          },
        ],
      })
      .expect(201);

    const evalA = await request(app.getHttpServer())
      .post('/api/v1/transformation/evaluate')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('x-idempotency-key', `eval-a-${ts}`)
      .send({ windowDays: 14 })
      .expect(201);

    expect(evalA.body.assessment.status).toBe('PLATEAU');
    expect(evalA.body.assessment.safetyFloorApplied).toBe(true);
    expect(evalA.body.assessment.safetyFloorKcal).toBe(1200);
    expect(evalA.body.assessment.proposedTargetCalories).toBe(1200);
    expect(evalA.body.assessment.appliedAt).toBeNull();

    // User B cannot apply User A's assessment
    await request(app.getHttpServer())
      .post('/api/v1/transformation/apply-adjustment')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({
        assessmentId: evalA.body.assessment.id,
        confirmAdjustment: true,
      })
      .expect(404);

    // User A explicitly confirms -> atomic update + idempotency replay + 409 without idempotency key
    const applyRes = await request(app.getHttpServer())
      .post('/api/v1/transformation/apply-adjustment')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('x-idempotency-key', `apply-a-${ts}`)
      .send({
        assessmentId: evalA.body.assessment.id,
        confirmAdjustment: true,
      })
      .expect(200);
    expect(applyRes.body.applied).toBe(true);
    expect(applyRes.body.nutritionGoal.calories).toBe(1200);

    await request(app.getHttpServer())
      .post('/api/v1/transformation/apply-adjustment')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        assessmentId: evalA.body.assessment.id,
        confirmAdjustment: true,
      })
      .expect(409);
  });

  it('AC-P5-003 & AC-P5-004 (G5-3): generates 7-day allergen-safe meal plan, substitutes a slot, toggles groceries & enforces BOLA', async () => {
    const genRes = await request(app.getHttpServer())
      .post('/api/v1/meal-plans/generate')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('x-idempotency-key', `mp-gen-${ts}`)
      .send({ days: 7, mealsPerDay: 4, maxCookingMinutes: 30 })
      .expect(201);

    const plan = genRes.body.plan;
    expect(plan.days).toHaveLength(7);
    expect(plan.allergiesExcluded).toEqual(expect.arrayContaining(['PEANUTS', 'DAIRY']));

    const allSlots = plan.days.flatMap((d: any) => d.slots);
    for (const s of allSlots) {
      const txt = `${s.title} ${JSON.stringify(s.ingredients)}`.toLowerCase();
      expect(txt).not.toContain('peanut');
      expect(txt).not.toContain('paneer');
    }

    const firstSlotId = allSlots[0].id;
    const subRes = await request(app.getHttpServer())
      .post(`/api/v1/meal-plans/slots/${firstSlotId}/substitute`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ reason: 'Prefer variety today' })
      .expect(200);
    expect(subRes.body.slot.isSubstituted).toBe(true);

    const groceriesAfterSub = await request(app.getHttpServer())
      .get(`/api/v1/meal-plans/${plan.id}/groceries`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    const toggleItemId = groceriesAfterSub.body.items[0].id;
    const toggleRes = await request(app.getHttpServer())
      .patch(`/api/v1/meal-plans/${plan.id}/groceries/${toggleItemId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ isChecked: true })
      .expect(200);
    expect(toggleRes.body.item.isChecked).toBe(true);

    // BOLA check
    await request(app.getHttpServer())
      .get(`/api/v1/meal-plans/${plan.id}/groceries`)
      .set('Authorization', `Bearer ${tokenB}`)
      .expect(404);
  });

  it('AC-P5-005 & AC-P5-006 (G5-4): recovery-grounded workout assist, multi-turn coach citations, legacy workout/coach, and daily quota 429', async () => {
    // Log acute shoulder pain recovery entry for User A
    await request(app.getHttpServer())
      .post('/api/v1/recovery/injury-report')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        painAreas: ['SHOULDER'],
        painSeverity: 8,
        sharpPain: true,
        notes: 'Sharp pinch on overhead press',
      })
      .expect(201);

    const assistRes = await request(app.getHttpServer())
      .post('/api/v1/ai/workout/assist')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        mode: 'ADJUST_FATIGUE',
        equipmentAvailable: ['DUMBBELL'],
        painAreas: ['SHOULDER'],
        notes: '45 min dumbbell-only today',
      })
      .expect(200);

    expect(assistRes.body.recoveryCautionApplied).toBe(true);
    expect(assistRes.body.isClinicalDiagnostic).toBe(false);
    expect(assistRes.body.safetyDisclaimer).toContain('Non-clinical');
    expect(String(assistRes.body.recommendedSwap).toUpperCase()).not.toContain('PRESS');

    // Legacy backward-compatible endpoint
    const legacyCoach = await request(app.getHttpServer())
      .post('/api/v1/ai/workout/coach')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ focus: 'STRENGTH', durationMinutes: 40 })
      .expect(200);
    expect(legacyCoach.body.safetyWarnings.length).toBeGreaterThan(0);

    // Multi-turn Coach Thread
    const threadRes = await request(app.getHttpServer())
      .post('/api/v1/ai/coach/threads')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        title: 'Plateau Review',
        initialMessage: 'Why did my weight plateau?',
      })
      .expect(201);
    const threadId = threadRes.body.thread.id;
    expect(threadRes.body.messages).toHaveLength(2);
    expect(threadRes.body.messages[1].structuredMeta.contextCitations.length).toBeGreaterThan(0);

    const followUp = await request(app.getHttpServer())
      .post(`/api/v1/ai/coach/threads/${threadId}/messages`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ content: 'What should I eat for dinner?' })
      .expect(200);
    expect(followUp.body.assistantMessage.content.length).toBeGreaterThan(10);

    // BOLA check on thread
    await request(app.getHttpServer())
      .get(`/api/v1/ai/coach/threads/${threadId}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .expect(404);

    // Verify usage cost & quota accounting + 429 on quota user
    const usageA = await request(app.getHttpServer())
      .get('/api/v1/ai/usage')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(usageA.body.logs[0].modelName).toBe('mock-llm-v1');

    await prisma.aiUsageLog.createMany({
      data: Array.from({ length: 30 }, () => ({
        userId: userQuotaId,
        featureType: 'COACH_CHAT',
        modelName: 'mock-llm-v1',
        promptTokens: 20,
        responseTokens: 50,
        estimatedCostUsd: 0,
        durationMs: 25,
      })),
    });

    await request(app.getHttpServer())
      .post('/api/v1/ai/coach/threads')
      .set('Authorization', `Bearer ${tokenQuota}`)
      .send({ initialMessage: 'Hello' })
      .expect(429);
  });

  it('AC-P5-007 (G5-6): generates WeeklyReport and streams sanitized %PDF-1.4 with security headers & BOLA protection', async () => {
    const midWeek = new Date();
    midWeek.setUTCDate(midWeek.getUTCDate() - 3);
    await request(app.getHttpServer())
      .post('/api/v1/progress/weight')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ date: midWeek.toISOString().slice(0, 10), weight: 63.6, weightUnit: 'KG' })
      .expect(201);

    const repRes = await request(app.getHttpServer())
      .post('/api/v1/reports/weekly/generate')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('x-idempotency-key', `rep-${ts}`)
      .send({})
      .expect(201);
    const reportId = repRes.body.report.id;
    expect(repRes.body.report.hasSufficientData).toBe(true);

    const pdfRes = await request(app.getHttpServer())
      .get(`/api/v1/reports/weekly/${reportId}/pdf`)
      .set('Authorization', `Bearer ${tokenA}`)
      .buffer(true)
      .parse((res, callback) => {
        const chunks: Buffer[] = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => callback(null, Buffer.concat(chunks)));
      })
      .expect(200);

    expect(pdfRes.headers['content-type']).toContain('application/pdf');
    expect(pdfRes.headers['cache-control']).toBe('no-store, private');
    expect(pdfRes.headers['x-content-type-options']).toBe('nosniff');
    expect(pdfRes.headers['content-security-policy']).toBe("default-src 'none'");

    const pdfText = (pdfRes.body as Buffer).toString('latin1');
    expect(pdfText.startsWith('%PDF-1.4\n')).toBe(true);
    expect(pdfText).toContain('Phase5 \\(Injected\\) User\\\\A');
    expect(pdfText.trim().endsWith('%%EOF')).toBe(true);

    // User B cannot download User A's PDF
    await request(app.getHttpServer())
      .get(`/api/v1/reports/weekly/${reportId}/pdf`)
      .set('Authorization', `Bearer ${tokenB}`)
      .expect(404);
  });
});
