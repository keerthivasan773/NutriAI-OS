import { Test, TestingModule } from '@nestjs/testing';
import {
  HttpException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import {
  AuthProvider,
  PlanTier,
  UserRole,
  VerificationPurpose,
} from '@prisma/client';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { AuthService, parseDurationMs } from './auth.service';
import { UsersService } from '../users/users.service';
import { PrismaService } from '../prisma/prisma.service';
import { EmailDeliveryService } from '../email/email-delivery.service';
import { JwtStrategy } from './strategies/jwt.strategy';

jest.mock('bcrypt', () => ({
  hash: jest.fn(),
  compare: jest.fn(),
}));

describe('AuthService & JwtStrategy (Phase 9 OTP + Lockout + Claim Pinning)', () => {
  let service: AuthService;
  let usersServiceMock: any;
  let jwtServiceMock: any;
  let prismaMock: any;
  let configServiceMock: any;
  let emailDeliveryMock: any;
  let latestDispatchedOtp: string;

  const activeUser = {
    id: 'user-1',
    email: 'alex@example.com',
    name: 'Alex',
    passwordHash: 'hashed-pw',
    role: UserRole.USER,
    planTier: PlanTier.FREE,
    authProvider: AuthProvider.LOCAL,
    emailVerifiedAt: null,
    failedLoginAttempts: 0,
    lockedUntil: null,
    deletedAt: null,
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    latestDispatchedOtp = '';

    usersServiceMock = {
      findByEmail: jest.fn(),
      create: jest.fn(),
      findById: jest.fn(),
    };

    jwtServiceMock = {
      signAsync: jest.fn().mockResolvedValue('signed-jwt-token'),
    };

    let storedChallenge: any = null;

    prismaMock = {
      user: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn().mockImplementation(async ({ data }: any) => ({
          ...activeUser,
          ...data,
        })),
      },
      refreshToken: {
        create: jest.fn(),
        findUnique: jest.fn(),
        updateMany: jest.fn(),
      },
      authVerificationChallenge: {
        create: jest.fn().mockImplementation(async ({ data }: any) => {
          storedChallenge = {
            id: '11111111-1111-4111-8111-111111111111',
            consumedAt: null,
            ...data,
          };
          return storedChallenge;
        }),
        findUnique: jest.fn().mockImplementation(async () =>
          storedChallenge
            ? {
                ...storedChallenge,
                user: { ...activeUser, profile: null },
              }
            : null,
        ),
        update: jest.fn().mockImplementation(async ({ data }: any) => {
          if (storedChallenge) {
            if (typeof data.attempts === 'object' && data.attempts?.increment) {
              storedChallenge.attempts += data.attempts.increment;
            }
            if (typeof data.resendCount === 'object' && data.resendCount?.increment) {
              storedChallenge.resendCount += data.resendCount.increment;
            }
            Object.entries(data).forEach(([k, v]) => {
              if (k !== 'attempts' && k !== 'resendCount') {
                storedChallenge[k] = v;
              }
            });
          }
          return storedChallenge;
        }),
        updateMany: jest.fn().mockImplementation(async ({ data }: any) => {
          if (!storedChallenge || storedChallenge.consumedAt !== null) {
            return { count: 0 };
          }
          storedChallenge.consumedAt = data.consumedAt;
          return { count: 1 };
        }),
      },
      userProfile: {
        findUnique: jest.fn().mockResolvedValue(null),
      },
      $transaction: jest.fn(async (cb: (tx: any) => Promise<any>) => cb(prismaMock)),
    };

    configServiceMock = {
      get: jest.fn((key: string) => {
        if (key === 'JWT_REFRESH_EXPIRES_IN') return '30d';
        if (key === 'JWT_ACCESS_SECRET') return 'super-secret-key-at-least-32-chars-long';
        if (key === 'GOOGLE_CLIENT_ID') return 'test-google-client-id.apps.googleusercontent.com';
        if (key === 'JWT_ISSUER') return 'nutriai-os-api';
        if (key === 'JWT_AUDIENCE') return 'nutriai-os-web';
        if (key === 'NODE_ENV') return 'test';
        return undefined;
      }),
    };

    emailDeliveryMock = {
      sendVerificationOtp: jest.fn(async (params: { code: string }) => {
        latestDispatchedOtp = params.code;
        return { channel: 'SANDBOX' as const, devPreviewCode: params.code };
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsersService, useValue: usersServiceMock },
        { provide: JwtService, useValue: jwtServiceMock },
        { provide: PrismaService, useValue: prismaMock },
        { provide: ConfigService, useValue: configServiceMock },
        { provide: EmailDeliveryService, useValue: emailDeliveryMock },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  describe('parseDurationMs', () => {
    it('accurately parses d, h, m, s units and falls back safely', () => {
      expect(parseDurationMs('30d')).toBe(30 * 24 * 60 * 60 * 1000);
      expect(parseDurationMs('12h')).toBe(12 * 60 * 60 * 1000);
      expect(parseDurationMs('15m')).toBe(15 * 60 * 1000);
      expect(parseDurationMs('45s')).toBe(45 * 1000);
      expect(parseDurationMs('invalid', 1000)).toBe(1000);
    });
  });

  describe('register + 2-step OTP challenge', () => {
    it('creates user, issues 6-digit EMAIL_REGISTER OTP challenge (no JWT yet), then issues tokens on verifyChallenge', async () => {
      usersServiceMock.findByEmail.mockResolvedValue(null);
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed-12');
      usersServiceMock.create.mockResolvedValue(activeUser);

      const challengeRes = await service.register({
        name: 'Alex',
        email: 'alex@example.com',
        password: 'password123',
      });

      expect(bcrypt.hash).toHaveBeenCalledWith('password123', 12);
      expect(challengeRes.data.verificationRequired).toBe(true);
      expect(challengeRes.data.purpose).toBe(VerificationPurpose.EMAIL_REGISTER);
      expect((challengeRes.data as any).accessToken).toBeUndefined();
      expect(latestDispatchedOtp).toMatch(/^\d{6}$/);

      // Wrong OTP increments attempts and fails cleanly
      await expect(
        service.verifyChallenge({
          challengeId: challengeRes.data.challengeId,
          code: latestDispatchedOtp === '000000' ? '111111' : '000000',
        }),
      ).rejects.toThrow(UnauthorizedException);

      // Correct OTP consumes challenge atomically and mints jti-pinned JWT
      const verified = await service.verifyChallenge(
        {
          challengeId: challengeRes.data.challengeId,
          code: latestDispatchedOtp,
        },
        { ip: '203.0.113.10', userAgent: 'NutriTest/1.0' },
      );

      expect(jwtServiceMock.signAsync).toHaveBeenCalledWith(
        {
          sub: 'user-1',
          email: 'alex@example.com',
          role: UserRole.USER,
          planTier: PlanTier.FREE,
        },
        expect.objectContaining({
          jwtid: expect.any(String),
        }),
      );
      expect(prismaMock.refreshToken.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            ipHash: expect.any(String),
            userAgentHash: expect.any(String),
          }),
        }),
      );
      expect(verified.data.accessToken).toBe('signed-jwt-token');
      expect(verified.data.user.email).toBe('alex@example.com');

      // Replaying same consumed challenge fails closed
      await expect(
        service.verifyChallenge({
          challengeId: challengeRes.data.challengeId,
          code: latestDispatchedOtp,
        }),
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('login + anti-enumeration + account lockout', () => {
    it('executes constant-time dummy bcrypt.compare for soft-deleted and unknown accounts', async () => {
      usersServiceMock.findByEmail.mockResolvedValue({
        ...activeUser,
        deletedAt: new Date(),
      });
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      await expect(
        service.login({ email: 'alex@example.com', password: 'password123' }),
      ).rejects.toThrow(UnauthorizedException);
      expect(bcrypt.compare).toHaveBeenCalledTimes(1);
    });

    it('locks account with HTTP 423 after 5 failed password attempts', async () => {
      usersServiceMock.findByEmail.mockResolvedValue({
        ...activeUser,
        failedLoginAttempts: 4,
      });
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);
      prismaMock.user.update
        .mockResolvedValueOnce({ failedLoginAttempts: 5 })
        .mockResolvedValueOnce({ ...activeUser, lockedUntil: new Date(Date.now() + 900_000) });

      await expect(
        service.login({ email: 'alex@example.com', password: 'wrong' }),
      ).rejects.toThrow(UnauthorizedException);

      usersServiceMock.findByEmail.mockResolvedValue({
        ...activeUser,
        failedLoginAttempts: 5,
        lockedUntil: new Date(Date.now() + 900_000),
      });

      await expect(
        service.login({ email: 'alex@example.com', password: 'password123' }),
      ).rejects.toThrow(HttpException);
    });

    it('issues EMAIL_LOGIN OTP challenge on valid credentials and resets failedLoginAttempts', async () => {
      usersServiceMock.findByEmail.mockResolvedValue({
        ...activeUser,
        failedLoginAttempts: 2,
      });
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);

      const res = await service.login({
        email: 'alex@example.com',
        password: 'password123',
      });

      expect(res.data.verificationRequired).toBe(true);
      expect(res.data.purpose).toBe(VerificationPurpose.EMAIL_LOGIN);
      expect(prismaMock.user.update).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        data: { failedLoginAttempts: 0, lockedUntil: null },
      });
    });
  });

  describe('refreshTokens & logoutAll', () => {
    it('rotates refresh token atomically inside prisma.$transaction using updateMany', async () => {
      const future = new Date(Date.now() + 60_000);
      prismaMock.refreshToken.findUnique.mockResolvedValue({
        id: 'rt-1',
        userId: 'user-1',
        revokedAt: null,
        expiresAt: future,
        user: { ...activeUser, profile: null },
      });
      prismaMock.refreshToken.updateMany.mockResolvedValue({ count: 1 });

      const res = await service.refreshTokens('raw-refresh-token', {
        ip: '198.51.100.2',
        userAgent: 'Chrome',
      });

      expect(prismaMock.$transaction).toHaveBeenCalledTimes(1);
      expect(prismaMock.refreshToken.updateMany).toHaveBeenCalledWith({
        where: { id: 'rt-1', revokedAt: null },
        data: { revokedAt: expect.any(Date) },
      });
      expect(res.data.accessToken).toBe('signed-jwt-token');
    });

    it('logoutAll revokes all active refresh tokens for user', async () => {
      await service.logoutAll('user-1');
      expect(prismaMock.refreshToken.updateMany).toHaveBeenCalledWith({
        where: { userId: 'user-1', revokedAt: null },
        data: { revokedAt: expect.any(Date) },
      });
    });

    it('logout scopes revocation strictly to { tokenHash, userId, revokedAt: null }', async () => {
      const rawToken = 'other-users-refresh-token';
      const expectedHash = crypto.createHash('sha256').update(rawToken).digest('hex');
      await service.logout('user-a', rawToken);
      expect(prismaMock.refreshToken.updateMany).toHaveBeenCalledWith({
        where: {
          tokenHash: expectedHash,
          userId: 'user-a',
          revokedAt: null,
        },
        data: { revokedAt: expect.any(Date) },
      });
    });
  });

  describe('JwtStrategy', () => {
    it('fails closed in production when JWT_ACCESS_SECRET is < 32 chars', () => {
      const prodConfig = {
        get: jest.fn((key: string) => {
          if (key === 'NODE_ENV') return 'production';
          if (key === 'JWT_ACCESS_SECRET') return 'short-secret';
          return undefined;
        }),
      } as unknown as ConfigService;

      expect(() => new JwtStrategy(prodConfig, usersServiceMock)).toThrow();
    });

    it('rejects JWT lacking jti claim or belonging to soft-deleted user', async () => {
      const strategy = new JwtStrategy(configServiceMock, usersServiceMock);
      await expect(
        strategy.validate({ sub: 'user-1', email: 'alex@example.com' }),
      ).rejects.toThrow(UnauthorizedException);

      usersServiceMock.findById.mockResolvedValue({
        ...activeUser,
        deletedAt: new Date(),
      });

      await expect(
        strategy.validate({
          sub: 'user-1',
          email: 'alex@example.com',
          jti: '11111111-1111-4111-8111-111111111111',
        }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('returns id, email, role, and planTier from DB for active user with valid jti', async () => {
      const strategy = new JwtStrategy(configServiceMock, usersServiceMock);
      usersServiceMock.findById.mockResolvedValue({
        ...activeUser,
        role: UserRole.ADMIN,
        planTier: PlanTier.PRO,
      });

      await expect(
        strategy.validate({
          sub: 'user-1',
          email: 'alex@example.com',
          jti: '11111111-1111-4111-8111-111111111111',
        }),
      ).resolves.toEqual({
        id: 'user-1',
        email: 'alex@example.com',
        role: UserRole.ADMIN,
        planTier: PlanTier.PRO,
      });
    });
  });

  describe('Phase 8/9 Google OAuth & Mandatory OTP Challenge', () => {
    it('runs timing-safe dummy bcrypt.compare on passwordless Google user during email login', async () => {
      usersServiceMock.findByEmail.mockResolvedValue({
        ...activeUser,
        passwordHash: null,
        authProvider: AuthProvider.GOOGLE,
      });
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      await expect(
        service.login({ email: 'alex@example.com', password: 'Password123!' }),
      ).rejects.toThrow(UnauthorizedException);
      expect(bcrypt.compare).toHaveBeenCalledTimes(1);
    });

    it('fails closed with 503 if GOOGLE_CLIENT_ID is missing', async () => {
      configServiceMock.get.mockImplementation((key: string) =>
        key === 'GOOGLE_CLIENT_ID' ? '' : 'val',
      );
      await expect(service.authenticateWithGoogle('token')).rejects.toThrow(
        ServiceUnavailableException,
      );
    });

    it('rejects Google token with email_verified !== true', async () => {
      jest.spyOn(service, 'verifyGoogleIdToken').mockResolvedValue({
        sub: 'google-sub-1',
        iss: 'https://accounts.google.com',
        aud: 'test-google-client-id.apps.googleusercontent.com',
        email: 'spoof@example.com',
        email_verified: false,
      } as any);

      await expect(service.authenticateWithGoogle('fake-token')).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('creates passwordless GOOGLE user and issues GOOGLE_SIGNUP OTP challenge', async () => {
      jest.spyOn(service, 'verifyGoogleIdToken').mockResolvedValue({
        sub: 'google-sub-new',
        iss: 'https://accounts.google.com',
        aud: 'test-google-client-id.apps.googleusercontent.com',
        email: 'newgoogle@example.com',
        email_verified: true,
        name: 'Google Athlete',
      } as any);

      prismaMock.user.findUnique.mockResolvedValue(null);
      prismaMock.user.findFirst.mockResolvedValue(null);
      prismaMock.user.create.mockResolvedValue({
        id: 'user-google-1',
        email: 'newgoogle@example.com',
        name: 'Google Athlete',
        passwordHash: null,
        googleId: 'google-sub-new',
        authProvider: AuthProvider.GOOGLE,
        role: UserRole.USER,
        planTier: PlanTier.FREE,
        deletedAt: null,
      });

      const res = await service.authenticateWithGoogle('valid-google-token');
      expect(res.data.verificationRequired).toBe(true);
      expect(res.data.purpose).toBe(VerificationPurpose.GOOGLE_SIGNUP);
      expect(res.data.isNewUser).toBe(true);
      expect((res.data as any).accessToken).toBeUndefined();
      expect(prismaMock.user.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            passwordHash: null,
            googleId: 'google-sub-new',
            authProvider: AuthProvider.GOOGLE,
          }),
        }),
      );
    });
  });
});
