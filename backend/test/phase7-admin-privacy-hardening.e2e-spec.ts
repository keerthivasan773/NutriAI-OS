import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { UserRole } from '@prisma/client';
import request = require('supertest');
import { AppModule } from '../src/app.module';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Phase 7 Admin Console, Account Privacy Export/Delete & Hardening (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const ts = Date.now();
  const adminEmail = `phase7-admin-${ts}@nutriai.local`;
  const userEmail = `phase7-user-${ts}@nutriai.local`;
  const deleteEmail = `phase7-delete-${ts}@nutriai.local`;
  let adminToken = '';
  let adminId = '';
  let userToken = '';
  let userId = '';
  let deleteToken = '';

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

    // Self-register rejecting role escalation
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: `escalate-${ts}@nutriai.local`,
        password: 'Password123!',
        name: 'Escalator',
        role: 'ADMIN',
      })
      .expect(400);

    const chalAdmin = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email: adminEmail, password: 'Password123!', name: 'Phase7 Admin' })
      .expect(201);
    const regAdmin = await request(app.getHttpServer())
      .post('/api/v1/auth/verify-challenge')
      .send({
        challengeId: chalAdmin.body.data.challengeId,
        code: chalAdmin.body.data.devPreviewCode,
      })
      .expect(200);
    adminId = regAdmin.body.data.user.id;
    adminToken = regAdmin.body.data.accessToken;
    expect(regAdmin.body.data.user.role).toBe('USER');

    // Promote via authoritative DB action (no HTTP backdoor exists)
    await prisma.user.update({
      where: { id: adminId },
      data: { role: UserRole.ADMIN },
    });

    const chalUser = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email: userEmail, password: 'Password123!', name: 'Phase7 Member' })
      .expect(201);
    const regUser = await request(app.getHttpServer())
      .post('/api/v1/auth/verify-challenge')
      .send({
        challengeId: chalUser.body.data.challengeId,
        code: chalUser.body.data.devPreviewCode,
      })
      .expect(200);
    userId = regUser.body.data.user.id;
    userToken = regUser.body.data.accessToken;

    const chalDel = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email: deleteEmail, password: 'Password123!', name: 'Phase7 Erasure' })
      .expect(201);
    const regDel = await request(app.getHttpServer())
      .post('/api/v1/auth/verify-challenge')
      .send({
        challengeId: chalDel.body.data.challengeId,
        code: chalDel.body.data.devPreviewCode,
      })
      .expect(200);
    deleteToken = regDel.body.data.accessToken;
  }, 30000);

  afterAll(async () => {
    await prisma.user.deleteMany({
      where: { email: { in: [adminEmail, userEmail, deleteEmail] } },
    });
    await app.close();
  }, 30000);

  it('G7-1 & G7-2: blocks unauthenticated (401), non-admin users (403), and admin self-demotion (400)', async () => {
    await request(app.getHttpServer()).get('/api/v1/admin/overview').expect(401);

    await request(app.getHttpServer())
      .get('/api/v1/admin/overview')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(403);
    await request(app.getHttpServer())
      .get('/api/v1/admin/users')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(403);
    await request(app.getHttpServer())
      .get('/api/v1/admin/ai-usage')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .patch(`/api/v1/admin/users/${adminId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: 'USER' })
      .expect(400);

    await request(app.getHttpServer())
      .patch(`/api/v1/admin/users/${adminId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isDeleted: true })
      .expect(400);
  });

  it('G7-3 & G7-4 & AC-P7-001..003: manages user plan tier, curates/promotes catalog items, and emits immutable audit logs', async () => {
    const overview = await request(app.getHttpServer())
      .get('/api/v1/admin/overview')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(overview.body.databaseStatus).toBe('connected');
    expect(overview.body.users.total).toBeGreaterThanOrEqual(2);

    const usersRes = await request(app.getHttpServer())
      .get('/api/v1/admin/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(JSON.stringify(usersRes.body)).not.toContain('passwordHash');

    const upgraded = await request(app.getHttpServer())
      .patch(`/api/v1/admin/users/${userId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ planTier: 'PRO' })
      .expect(200);
    expect(upgraded.body.planTier).toBe('PRO');
    expect(typeof upgraded.body.onboardingCompleted).toBe('boolean');

    // User creates custom food; admin verifies & promotes it to global catalog
    const customFood = await request(app.getHttpServer())
      .post('/api/v1/foods/custom')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        name: `Community Poha ${ts}`,
        cuisine: 'PAN_INDIAN',
        category: 'GRAIN',
        caloriesPer100g: 158,
        proteinPer100g: 3.1,
        carbsPer100g: 31.2,
        fatPer100g: 2.1,
      })
      .expect(201);

    const promoted = await request(app.getHttpServer())
      .patch(`/api/v1/admin/foods/${customFood.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ promoteToGlobal: true })
      .expect(200);
    expect(promoted.body.isVerified).toBe(true);
    expect(promoted.body.createdByUserId).toBeNull();

    // Admin creates & deletes a curated exercise
    const ex = await request(app.getHttpServer())
      .post('/api/v1/admin/exercises')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: `Curated Bulgarian Split Squat ${ts}`,
        primaryMuscle: 'Quads',
        equipment: 'DUMBBELLS',
        movementPattern: 'LEGS',
      })
      .expect(201);
    await request(app.getHttpServer())
      .delete(`/api/v1/admin/exercises/${ex.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    // Clean up promoted food
    await request(app.getHttpServer())
      .delete(`/api/v1/admin/foods/${customFood.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    // AI telemetry & immutable audit logs
    const aiRes = await request(app.getHttpServer())
      .get('/api/v1/admin/ai-usage?days=30')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(aiRes.body.windowDays).toBe(30);

    const audits = await request(app.getHttpServer())
      .get('/api/v1/admin/audit-logs?limit=10')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(audits.body.items.length).toBeGreaterThanOrEqual(4);
    expect(audits.body.items.some((a: any) => a.action === 'FOOD_VERIFIED')).toBe(true);
  });

  it('G7-5 & G7-6 & G7-7 & AC-P7-004/005: sanitized GDPR export, password-confirmed account delete, and x-request-id correlation', async () => {
    // Request correlation header check
    const corrRes = await request(app.getHttpServer())
      .get('/api/v1/users/me/export')
      .set('Authorization', `Bearer ${deleteToken}`)
      .set('x-request-id', 'trace-p7-test-1234')
      .expect(200);
    expect(corrRes.headers['x-request-id']).toBe('trace-p7-test-1234');
    expect(corrRes.body.schemaVersion).toBe('nutriai-export-v1');
    expect(corrRes.body.account.email).toBe(deleteEmail);
    const serialized = JSON.stringify(corrRes.body);
    expect(serialized).not.toContain('passwordHash');
    expect(serialized).not.toContain('accessTokenEnc');

    // Wrong password blocked
    await request(app.getHttpServer())
      .delete('/api/v1/users/me')
      .set('Authorization', `Bearer ${deleteToken}`)
      .send({ currentPassword: 'WrongPassword99!' })
      .expect(401);

    // Correct password soft-deletes & revokes tokens immediately
    const delRes = await request(app.getHttpServer())
      .delete('/api/v1/users/me')
      .set('Authorization', `Bearer ${deleteToken}`)
      .send({ currentPassword: 'Password123!' })
      .expect(200);
    expect(delRes.body.deleted).toBe(true);

    // Existing token now rejected immediately by JwtStrategy
    await request(app.getHttpServer())
      .get('/api/v1/users/me/profile')
      .set('Authorization', `Bearer ${deleteToken}`)
      .expect(401);

    // Re-login blocked cleanly
    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: deleteEmail, password: 'Password123!' })
      .expect(401);
  });
});
