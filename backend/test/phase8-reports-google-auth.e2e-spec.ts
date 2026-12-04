import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import request = require('supertest');
import { AppModule } from '../src/app.module';
import { AuthService } from '../src/auth/auth.service';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';

describe('Phase 8 In-App Weekly Report & Google OAuth E2E', () => {
  let app: INestApplication;
  let authService: AuthService;
  let configService: ConfigService;

  const ts = Date.now();
  const userAEmail = `p8a-${ts}@nutriai.local`;
  const userBEmail = `p8b-${ts}@nutriai.local`;
  const googleEmail = `p8google-${ts}@gmail.com`;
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

    authService = app.get(AuthService);
    configService = app.get(ConfigService);

    const chalA = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email: userAEmail, password: 'Password123!', name: 'Phase8 User A' })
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
      .send({ email: userBEmail, password: 'Password123!', name: 'Phase8 User B' })
      .expect(201);
    const regB = await request(app.getHttpServer())
      .post('/api/v1/auth/verify-challenge')
      .send({
        challengeId: chalB.body.data.challengeId,
        code: chalB.body.data.devPreviewCode,
      })
      .expect(200);
    tokenB = regB.body.data.accessToken;
  });

  afterAll(async () => {
    jest.restoreAllMocks();
    await app.close();
  });

  it('G8-7 & AC-P8-001: generates weekly report, serves full in-app detail GET /reports/weekly/:id, and blocks cross-user IDOR (404)', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/progress/weight')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ date: '2026-12-01', weight: 79.4, weightUnit: 'KG' })
      .expect(201);
    await request(app.getHttpServer())
      .post('/api/v1/progress/weight')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ date: '2026-12-03', weight: 78.9, weightUnit: 'KG' })
      .expect(201);

    const genRes = await request(app.getHttpServer())
      .post('/api/v1/reports/weekly/generate')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ weekStartDate: '2026-11-28' })
      .expect(201);

    const reportId = genRes.body.report.id as string;
    expect(reportId).toBeTruthy();

    const listRes = await request(app.getHttpServer())
      .get('/api/v1/reports/weekly?limit=5')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(listRes.body.items[0].factsUsed).toBeDefined();
    expect(listRes.body.items[0].estimates.isClinicalDiagnostic).toBe(false);

    const detailRes = await request(app.getHttpServer())
      .get(`/api/v1/reports/weekly/${reportId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(detailRes.body.report.id).toBe(reportId);
    expect(detailRes.body.estimates.isClinicalDiagnostic).toBe(false);
    expect(detailRes.body.series.weights.length).toBeGreaterThanOrEqual(2);
    expect(detailRes.body.sections.training).toBeDefined();

    // Cross-user IDOR check returns uniform 404
    await request(app.getHttpServer())
      .get(`/api/v1/reports/weekly/${reportId}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .expect(404);
  });

  it('G8-1..G8-6 & AC-P8-003/004: verifies Google token, enforces email_verified, prevents passwordless login crash, and handles dual-mode delete', async () => {
    const origGet = configService.get.bind(configService);
    jest.spyOn(configService, 'get').mockImplementation((key: string, ...rest: any[]) => {
      if (key === 'GOOGLE_CLIENT_ID') {
        return 'test-google-client.apps.googleusercontent.com';
      }
      return origGet(key, ...(rest as [any]));
    });

    const verifySpy = jest.spyOn(authService, 'verifyGoogleIdToken');

    // Unverified Google email rejected (401)
    verifySpy.mockResolvedValueOnce({
      sub: `g-unverified-${ts}`,
      iss: 'https://accounts.google.com',
      aud: 'test-google-client.apps.googleusercontent.com',
      email: googleEmail,
      email_verified: false,
    } as any);

    await request(app.getHttpServer())
      .post('/api/v1/auth/google')
      .send({ idToken: 'unverified-id-token' })
      .expect(401);

    // Valid Google signup creates GOOGLE passwordless account with hasPassword: false
    verifySpy.mockResolvedValueOnce({
      sub: `g-sub-${ts}`,
      iss: 'https://accounts.google.com',
      aud: 'test-google-client.apps.googleusercontent.com',
      email: googleEmail,
      email_verified: true,
      name: 'Google E2E Athlete',
    } as any);

    const googleChallengeRes = await request(app.getHttpServer())
      .post('/api/v1/auth/google')
      .send({ idToken: 'valid-google-id-token' })
      .expect(200);

    expect(googleChallengeRes.body.data.verificationRequired).toBe(true);
    expect(googleChallengeRes.body.data.purpose).toBe('GOOGLE_SIGNUP');
    expect(googleChallengeRes.body.data.isNewUser).toBe(true);
    expect(googleChallengeRes.body.data.accessToken).toBeUndefined();

    const googleRes = await request(app.getHttpServer())
      .post('/api/v1/auth/verify-challenge')
      .send({
        challengeId: googleChallengeRes.body.data.challengeId,
        code: googleChallengeRes.body.data.devPreviewCode,
      })
      .expect(200);

    expect(googleRes.body.data.isNewUser).toBe(true);
    expect(googleRes.body.data.user.hasPassword).toBe(false);
    expect(googleRes.body.data.user.authProvider).toBe('GOOGLE');
    const googleToken = googleRes.body.data.accessToken as string;

    // Email/password login on passwordless Google account returns clean 401
    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: googleEmail, password: 'Password123!' })
      .expect(401);

    // Profile exposes hasPassword: false without passwordHash
    const profRes = await request(app.getHttpServer())
      .get('/api/v1/users/me/profile')
      .set('Authorization', `Bearer ${googleToken}`)
      .expect(200);
    expect(profRes.body.user.hasPassword).toBe(false);
    expect(JSON.stringify(profRes.body)).not.toContain('passwordHash');

    // LOCAL password account cannot bypass delete via confirmText: 'DELETE'
    await request(app.getHttpServer())
      .delete('/api/v1/users/me')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ confirmText: 'DELETE' })
      .expect(401);

    // Passwordless Google account deletes cleanly with confirmText: 'DELETE'
    await request(app.getHttpServer())
      .delete('/api/v1/users/me')
      .set('Authorization', `Bearer ${googleToken}`)
      .send({ confirmText: 'DELETE' })
      .expect(200);

    // Soft-deleted Google user blocked on re-login via Google
    verifySpy.mockResolvedValueOnce({
      sub: `g-sub-${ts}`,
      iss: 'https://accounts.google.com',
      aud: 'test-google-client.apps.googleusercontent.com',
      email: googleEmail,
      email_verified: true,
    } as any);

    await request(app.getHttpServer())
      .post('/api/v1/auth/google')
      .send({ idToken: 'valid-google-id-token-after-delete' })
      .expect(401);
  });
});
