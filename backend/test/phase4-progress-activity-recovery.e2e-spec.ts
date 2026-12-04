import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request = require('supertest');
import { AppModule } from '../src/app.module';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { PrismaService } from '../src/prisma/prisma.service';

function makeMinimalJpegWithGps(): Buffer {
  const soi = Buffer.from([0xff, 0xd8]);
  const exifData = Buffer.from('Exif\0\0GPS_LAT_12_LON_77', 'ascii');
  const app1Len = Buffer.alloc(2);
  app1Len.writeUInt16BE(exifData.length + 2);
  const app1 = Buffer.concat([Buffer.from([0xff, 0xe1]), app1Len, exifData]);

  const sof0Payload = Buffer.from([0x08, 0x00, 0x01, 0x00, 0x01, 0x01, 0x01, 0x11, 0x00]);
  const sof0Len = Buffer.alloc(2);
  sof0Len.writeUInt16BE(sof0Payload.length + 2);
  const sof0 = Buffer.concat([Buffer.from([0xff, 0xc0]), sof0Len, sof0Payload]);

  const sos = Buffer.from([
    0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3f, 0x00, 0xaa, 0xff, 0xd9,
  ]);
  return Buffer.concat([soi, app1, sof0, sos]);
}

describe('Phase 4 Body Analytics, Activity, Private Photos, Habits & Recovery (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const ts = Date.now();
  const emailA = `phase4-a-${ts}@nutriai.local`;
  const emailB = `phase4-b-${ts}@nutriai.local`;
  let tokenA = '';
  let tokenB = '';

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
      .send({ email: emailA, password: 'Password123!', name: 'Phase4 User A' })
      .expect(201);
    const regA = await request(app.getHttpServer())
      .post('/api/v1/auth/verify-challenge')
      .send({
        challengeId: chalA.body.data.challengeId,
        code: chalA.body.data.devPreviewCode,
      })
      .expect(200);
    tokenA = regA.body.data.accessToken;

    const chalB = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email: emailB, password: 'Password123!', name: 'Phase4 User B' })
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
      .set('x-idempotency-key', `p4-ob-${ts}`)
      .send({
        age: 29,
        sex: 'MALE',
        heightCm: 178,
        currentWeightKg: 81,
        targetWeightKg: 75,
        activityLevel: 'MODERATELY_ACTIVE',
        experienceLevel: 'INTERMEDIATE',
        trainingEnvironment: 'GYM',
        availableEquipment: ['FULL_GYM'],
        dietaryPreferences: ['VEGETARIAN'],
        allergies: [],
        sleepTargetHours: 8,
        wakeTime: '06:30',
        bedTime: '22:30',
        weightUnit: 'LB',
        lengthUnit: 'IN',
        goalType: 'FAT_LOSS',
        targetRateKgPerWeek: -0.5,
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

  it('G4-1/G4-5/G4-6: rejects unauth requests, impossible calendar dates (2026-02-30), NaN/bounds, and mass assignment', async () => {
    await request(app.getHttpServer()).get('/api/v1/activity/daily').expect(401);
    await request(app.getHttpServer()).get('/api/v1/progress/weight').expect(401);
    await request(app.getHttpServer()).get('/api/v1/habits/daily').expect(401);
    await request(app.getHttpServer()).get('/api/v1/recovery/logs').expect(401);

    await request(app.getHttpServer())
      .put('/api/v1/activity/daily')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ date: '2026-02-30', steps: 5000 })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/v1/progress/weight')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        date: '2026-12-02',
        weight: 80,
        userId: '00000000-0000-0000-0000-000000000000',
      })
      .expect(400);

    await request(app.getHttpServer())
      .get('/api/v1/progress/photos/not-a-uuid/file?expires=9999999999&sig=' + 'a'.repeat(64))
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(400);
  });

  it('AC-P4-001: deduplicates wearable hashes and rejects overlapping cardio windows (409)', async () => {
    await request(app.getHttpServer())
      .put('/api/v1/activity/daily')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('x-idempotency-key', `act-day-${ts}`)
      .send({
        date: '2026-12-02',
        steps: 9000,
        includesCardioBurn: true,
        source: 'HEALTH_CONNECT',
        externalHash: `hc-day-${ts}`,
      })
      .expect(200);

    // Same externalHash on a different date -> 409 Conflict
    await request(app.getHttpServer())
      .put('/api/v1/activity/daily')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        date: '2026-12-01',
        steps: 9000,
        source: 'HEALTH_CONNECT',
        externalHash: `hc-day-${ts}`,
      })
      .expect(409);

    const cardio1 = await request(app.getHttpServer())
      .post('/api/v1/activity/cardio')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('x-idempotency-key', `cardio-1-${ts}`)
      .send({
        activityType: 'RUNNING',
        intensity: 'MODERATE',
        startedAt: '2026-12-02T07:00:00.000Z',
        endedAt: '2026-12-02T07:40:00.000Z',
        distanceKm: 5.5,
      })
      .expect(201);

    // Overlapping cardio window >= 50% -> 409 CARDIO_WINDOW_OVERLAP
    await request(app.getHttpServer())
      .post('/api/v1/activity/cardio')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('x-idempotency-key', `cardio-overlap-${ts}`)
      .send({
        activityType: 'CYCLING',
        startedAt: '2026-12-02T07:10:00.000Z',
        endedAt: '2026-12-02T07:45:00.000Z',
      })
      .expect(409);

    const dailySummary = await request(app.getHttpServer())
      .get('/api/v1/activity/daily?date=2026-12-02')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(dailySummary.body.summary.isCalorieEstimate).toBe(true);
    expect(dailySummary.body.summary.deduplicationApplied).toBe(true);

    const cardioFiltered = await request(app.getHttpServer())
      .get('/api/v1/activity/cardio?startDate=2026-12-02&endDate=2026-12-02')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(cardioFiltered.body.meta.total).toBe(1);

    const cardioEmptyWindow = await request(app.getHttpServer())
      .get('/api/v1/activity/cardio?startDate=2026-11-01&endDate=2026-11-30')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(cardioEmptyWindow.body.meta.total).toBe(0);

    // User B cannot delete User A's cardio session
    await request(app.getHttpServer())
      .delete(`/api/v1/activity/cardio/${cardio1.body.session.id}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .expect(404);
  });

  it('AC-P4-002 & AC-P4-003: tracks weight (<2 honest INSUFFICIENT_DATA vs >=2 READY) and Navy Tape body measurements', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/progress/weight')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('x-idempotency-key', `w1-${ts}`)
      .send({ date: '2026-11-25', weight: 178.57, weightUnit: 'LB' }) // ~81.0 kg
      .expect(201);

    const singleTrend = await request(app.getHttpServer())
      .get('/api/v1/progress/weight?range=30d')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(singleTrend.body.hasSufficientTrendData).toBe(false);
    expect(singleTrend.body.weeklyRateKg).toBeNull();

    await request(app.getHttpServer())
      .post('/api/v1/progress/weight')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('x-idempotency-key', `w2-${ts}`)
      .send({ date: '2026-12-02', weight: 80.0, weightUnit: 'KG' })
      .expect(201);

    const readyTrend = await request(app.getHttpServer())
      .get('/api/v1/progress/weight?range=30d')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(readyTrend.body.hasSufficientTrendData).toBe(true);
    expect(readyTrend.body.totalDeltaKg).toBe(-1);

    // Log 2 Navy Tape measurements & verify uncertainty label
    await request(app.getHttpServer())
      .post('/api/v1/progress/measurements')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('x-idempotency-key', `m1-${ts}`)
      .send({
        measuredAt: '2026-11-25',
        waist: 88.9,
        neck: 38.1,
        lengthUnit: 'CM',
        estimationMethod: 'NAVY_TAPE',
      })
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/v1/progress/measurements')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('x-idempotency-key', `m2-${ts}`)
      .send({
        measuredAt: '2026-12-02',
        waist: 34, // 34 in = 86.36 cm
        neck: 15, // 15 in = 38.1 cm
        lengthUnit: 'IN',
        estimationMethod: 'NAVY_TAPE',
      })
      .expect(201);

    const mRes = await request(app.getHttpServer())
      .get('/api/v1/progress/measurements')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(mRes.body.hasSufficientData).toBe(true);
    expect(mRes.body.deltasFromBaseline.waistCm).toBeCloseTo(-2.54, 1);
    expect(mRes.body.items[0].disclaimer).toContain('NAVY_TAPE');

    // Out-of-bounds converted circumference (>200 cm) must fail cleanly before persistence
    await request(app.getHttpServer())
      .post('/api/v1/progress/measurements')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ measuredAt: '2026-12-02', waist: 86, lengthUnit: 'IN' })
      .expect(400);

    // Weight in LB above 400 lb (420 lb ~= 190.51 kg <= 400 kg) succeeds; 900 lb (> 882 lb) fails
    await request(app.getHttpServer())
      .post('/api/v1/progress/weight')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ date: '2026-12-02', weight: 420, weightUnit: 'LB' })
      .expect(201);
    await request(app.getHttpServer())
      .post('/api/v1/progress/weight')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ date: '2026-12-01', weight: 900, weightUnit: 'LB' })
      .expect(400);
  });

  it('AC-P4-004 & G4-2/G4-3: rejects spoofed SVG uploads, strips EXIF GPS bytes, serves private signed URLs with BOLA & header protection', async () => {
    // Reject SVG masquerading as image/jpeg
    await request(app.getHttpServer())
      .post('/api/v1/progress/photos')
      .set('Authorization', `Bearer ${tokenA}`)
      .field('angle', 'FRONT')
      .attach('photo', Buffer.from('<svg></svg>', 'utf8'), {
        filename: 'evil.jpg',
        contentType: 'image/jpeg',
      })
      .expect(400);

    // Upload real minimal JPEG containing GPS EXIF marker
    const uploadRes = await request(app.getHttpServer())
      .post('/api/v1/progress/photos')
      .set('Authorization', `Bearer ${tokenA}`)
      .field('angle', 'FRONT')
      .field('takenDate', '2026-12-02')
      .field('isFastedMorning', 'true')
      .attach('photo', makeMinimalJpegWithGps(), {
        filename: '../../etc/passwd.jpg',
        contentType: 'image/jpeg',
      })
      .expect(201);

    expect(uploadRes.body.photo.exifStripped).toBe(true);
    expect(uploadRes.body.strippedBytesCount).toBeGreaterThan(0);
    const signedUrl: string = uploadRes.body.photo.signedUrl;
    const photoId: string = uploadRes.body.photo.id;

    // Owner fetches signed photo URL -> 200 + strict security headers + zero EXIF GPS bytes
    const fileRes = await request(app.getHttpServer())
      .get(signedUrl)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(fileRes.headers['cache-control']).toBe('no-store, private');
    expect(fileRes.headers['x-content-type-options']).toBe('nosniff');
    expect(Buffer.isBuffer(fileRes.body) && fileRes.body.includes(Buffer.from('GPS_LAT_12'))).toBe(false);

    // Tampered signature -> 403
    await request(app.getHttpServer())
      .get(`${signedUrl.slice(0, -4)}0000`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(403);

    // Cross-user access -> 404
    await request(app.getHttpServer())
      .get(signedUrl)
      .set('Authorization', `Bearer ${tokenB}`)
      .expect(404);

    // Delete cleans up cleanly
    await request(app.getHttpServer())
      .delete(`/api/v1/progress/photos/${photoId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
  });

  it('AC-P4-006..008: toggles habit checklists cleanly and enforces injury STOP guidance + medical disclaimer', async () => {
    const habitRes = await request(app.getHttpServer())
      .post('/api/v1/habits/toggle')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('x-idempotency-key', `hab-${ts}`)
      .send({
        date: '2026-12-02',
        habitKey: 'hydration_target',
        label: 'Hit Hydration Goal',
        completed: true,
      })
      .expect(201);
    expect(habitRes.body.completedCount).toBeGreaterThanOrEqual(1);
    expect(habitRes.body.habits[0].currentStreakDays).toBeGreaterThanOrEqual(1);

    const injuryRes = await request(app.getHttpServer())
      .post('/api/v1/recovery/injury-report')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('x-idempotency-key', `inj-${ts}`)
      .send({
        date: '2026-12-02',
        painAreas: ['SHOULDER'],
        painSeverity: 8,
        sharpPain: true,
        notes: 'Sharp front deltoid pinch during pressing',
      })
      .expect(201);

    expect(injuryRes.body.recommendation).toBe('REST_DAY');
    expect(injuryRes.body.requiresMedicalAttention).toBe(true);
    expect(injuryRes.body.isClinicalDiagnostic).toBe(false);
    expect(injuryRes.body.disclaimer).toContain('not medical advice');
    const pushRule = injuryRes.body.movementGuidance.find(
      (g: any) => g.movementPattern === 'PUSH',
    );
    expect(pushRule.action).toBe('STOP');
  });
});
