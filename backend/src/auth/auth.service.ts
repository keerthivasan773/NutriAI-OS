import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  ServiceUnavailableException,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import {
  AuthProvider,
  PlanTier,
  Prisma,
  UserRole,
  VerificationPurpose,
} from '@prisma/client';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { OAuth2Client, TokenPayload } from 'google-auth-library';
import { UsersService } from '../users/users.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  EmailDeliveryService,
  maskEmailAddress,
} from '../email/email-delivery.service';
import {
  RegisterDto,
  LoginDto,
  VerifyChallengeDto,
  ResendChallengeDto,
} from './dto/auth.dto';

const BCRYPT_SALT_ROUNDS = 12;
const DEFAULT_REFRESH_EXPIRES_MS = 30 * 24 * 60 * 60 * 1000;
const CHALLENGE_TTL_MS = 10 * 60 * 1000;
const CHALLENGE_MAX_ATTEMPTS = 5;
const CHALLENGE_RESEND_COOLDOWN_MS = 60 * 1000;
const CHALLENGE_MAX_RESENDS = 5;
const ACCOUNT_LOCKOUT_THRESHOLD = 5;
const ACCOUNT_LOCKOUT_DURATION_MS = 15 * 60 * 1000;
const DUMMY_BCRYPT_HASH =
  '$2b$12$C6UzMDM.H6dfI/f/IKcEe.1lU3nC4sC8W8fO2Q2b/e5oG8U2b5Z1K';

export interface ClientMetadata {
  ip?: string;
  userAgent?: string;
}

export function parseDurationMs(
  duration: string | undefined,
  defaultMs = DEFAULT_REFRESH_EXPIRES_MS,
): number {
  if (!duration) {
    return defaultMs;
  }

  const trimmed = duration.trim().toLowerCase();
  const match = /^(\d+)\s*(d|h|m|s)?$/.exec(trimmed);
  if (!match) {
    return defaultMs;
  }

  const amount = parseInt(match[1], 10);
  if (!Number.isFinite(amount) || amount <= 0) {
    return defaultMs;
  }

  const unit = match[2] ?? 'd';
  const multipliers: Record<string, number> = {
    d: 24 * 60 * 60 * 1000,
    h: 60 * 60 * 1000,
    m: 60 * 1000,
    s: 1000,
  };

  return amount * (multipliers[unit] ?? multipliers.d);
}

@Injectable()
export class AuthService {
  private readonly googleClient = new OAuth2Client();

  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    private readonly emailDeliveryService: EmailDeliveryService,
  ) {}

  private hashClientSignal(raw: string | undefined): string | null {
    const trimmed = raw?.trim();
    if (!trimmed) return null;
    const salt =
      this.configService.get<string>('JWT_ACCESS_SECRET') || 'nutriai-dev-fp';
    return crypto
      .createHmac('sha256', salt)
      .update(trimmed.slice(0, 256))
      .digest('hex');
  }

  private deriveOtpHash(code: string, salt: string): string {
    return crypto.scryptSync(code, salt, 32).toString('hex');
  }

  private formatAuthUser(
    user: {
      id: string;
      email: string;
      name: string;
      role: UserRole;
      planTier: PlanTier;
      authProvider?: AuthProvider | null;
      passwordHash?: string | null;
      emailVerifiedAt?: Date | null;
    },
    onboardingCompletedAt: string | null,
  ) {
    const authProvider = user.authProvider ?? AuthProvider.LOCAL;
    const hasPassword =
      user.passwordHash !== undefined
        ? Boolean(user.passwordHash)
        : authProvider !== AuthProvider.GOOGLE;
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      planTier: user.planTier,
      authProvider,
      hasPassword,
      emailVerifiedAt: user.emailVerifiedAt
        ? user.emailVerifiedAt.toISOString()
        : null,
      onboardingCompletedAt,
    };
  }

  private async hashData(data: string): Promise<string> {
    return bcrypt.hash(data, BCRYPT_SALT_ROUNDS);
  }

  private async generateTokens(
    user: { id: string; email: string; role: UserRole; planTier: PlanTier },
    clientMeta?: ClientMetadata,
    tx?: Prisma.TransactionClient,
  ) {
    const accessToken = await this.jwtService.signAsync(
      {
        sub: user.id,
        email: user.email,
        role: user.role,
        planTier: user.planTier,
      },
      {
        jwtid: crypto.randomUUID(),
      },
    );

    const refreshToken = crypto.randomUUID();
    const tokenHash = crypto
      .createHash('sha256')
      .update(refreshToken)
      .digest('hex');

    const expiresInString = this.configService.get<string>(
      'JWT_REFRESH_EXPIRES_IN',
    );
    const expiresAt = new Date(Date.now() + parseDurationMs(expiresInString));

    const client = tx ?? this.prisma;
    await client.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt,
        ipHash: this.hashClientSignal(clientMeta?.ip),
        userAgentHash: this.hashClientSignal(clientMeta?.userAgent),
      },
    });

    return {
      accessToken,
      refreshToken,
    };
  }

  private async issueVerificationChallenge(params: {
    user: { id: string; email: string; name: string };
    purpose: VerificationPurpose;
    isNewUser: boolean;
  }) {
    const code = String(crypto.randomInt(100000, 1000000));
    const salt = crypto.randomBytes(16).toString('hex');
    const otpHash = this.deriveOtpHash(code, salt);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + CHALLENGE_TTL_MS);

    const challenge = await this.prisma.authVerificationChallenge.create({
      data: {
        userId: params.user.id,
        purpose: params.purpose,
        email: params.user.email,
        otpHash,
        salt,
        attempts: 0,
        maxAttempts: CHALLENGE_MAX_ATTEMPTS,
        resendCount: 0,
        lastSentAt: now,
        expiresAt,
        deliveryChannel: 'EMAIL',
        isNewUser: params.isNewUser,
      },
    });

    const delivery = await this.emailDeliveryService.sendVerificationOtp({
      to: params.user.email,
      name: params.user.name,
      code,
      purpose: params.purpose,
      ttlMinutes: 10,
    });

    if (delivery.channel !== challenge.deliveryChannel) {
      await this.prisma.authVerificationChallenge.update({
        where: { id: challenge.id },
        data: { deliveryChannel: delivery.channel },
      });
    }

    return {
      data: {
        verificationRequired: true as const,
        challengeId: challenge.id,
        purpose: challenge.purpose,
        maskedEmail: maskEmailAddress(params.user.email),
        expiresAt: expiresAt.toISOString(),
        resendCooldownSeconds: Math.round(CHALLENGE_RESEND_COOLDOWN_MS / 1000),
        isNewUser: params.isNewUser,
        deliveryChannel: delivery.channel,
        ...(delivery.devPreviewCode
          ? { devPreviewCode: delivery.devPreviewCode }
          : {}),
      },
    };
  }

  async register(dto: RegisterDto) {
    const existingUser = await this.usersService.findByEmail(dto.email);
    if (existingUser) {
      throw new ConflictException('Email already in use');
    }

    const passwordHash = await this.hashData(dto.password);
    const user = await this.usersService.create({
      email: dto.email,
      name: dto.name,
      passwordHash,
    });

    return this.issueVerificationChallenge({
      user,
      purpose: VerificationPurpose.EMAIL_REGISTER,
      isNewUser: true,
    });
  }

  async login(dto: LoginDto) {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const user =
      (await this.usersService.findByEmail(normalizedEmail)) ??
      (normalizedEmail !== dto.email.trim()
        ? await this.usersService.findByEmail(dto.email.trim())
        : null);

    if (!user || user.deletedAt !== null || !user.passwordHash) {
      await bcrypt.compare(dto.password, DUMMY_BCRYPT_HASH);
      throw new UnauthorizedException('Invalid credentials');
    }

    const now = new Date();
    if (user.lockedUntil && user.lockedUntil.getTime() > now.getTime()) {
      await bcrypt.compare(dto.password, user.passwordHash);
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((user.lockedUntil.getTime() - now.getTime()) / 1000),
      );
      throw new HttpException(
        {
          code: 'ACCOUNT_LOCKED',
          message:
            'Account temporarily locked due to repeated failed sign-in attempts. Try again later.',
          retryAfterSeconds,
        },
        423,
      );
    }

    const passwordMatches = await bcrypt.compare(
      dto.password,
      user.passwordHash,
    );
    if (!passwordMatches) {
      const updated = await this.prisma.user.update({
        where: { id: user.id },
        data: { failedLoginAttempts: { increment: 1 } },
        select: { failedLoginAttempts: true },
      });

      if (updated.failedLoginAttempts >= ACCOUNT_LOCKOUT_THRESHOLD) {
        const lockedUntil = new Date(
          Date.now() + ACCOUNT_LOCKOUT_DURATION_MS,
        );
        await this.prisma.user.update({
          where: { id: user.id },
          data: { lockedUntil },
        });
      }

      throw new UnauthorizedException('Invalid credentials');
    }

    if (user.failedLoginAttempts > 0 || user.lockedUntil !== null) {
      await this.prisma.user.update({
        where: { id: user.id },
        data: { failedLoginAttempts: 0, lockedUntil: null },
      });
    }

    return this.issueVerificationChallenge({
      user,
      purpose: VerificationPurpose.EMAIL_LOGIN,
      isNewUser: false,
    });
  }

  async verifyGoogleIdToken(
    idToken: string,
    googleClientId: string,
  ): Promise<TokenPayload> {
    const ticket = await this.googleClient.verifyIdToken({
      idToken,
      audience: googleClientId,
    });
    const payload = ticket.getPayload();
    if (!payload) {
      throw new UnauthorizedException('Invalid Google ID token payload');
    }
    return payload;
  }

  async authenticateWithGoogle(idToken: string) {
    const googleClientId = this.configService
      .get<string>('GOOGLE_CLIENT_ID')
      ?.trim();
    if (!googleClientId) {
      throw new ServiceUnavailableException({
        code: 'GOOGLE_AUTH_NOT_CONFIGURED',
        message: 'Google Sign-In is not configured on this server',
      });
    }

    let payload: TokenPayload;
    try {
      payload = await this.verifyGoogleIdToken(idToken, googleClientId);
    } catch (err) {
      if (err instanceof UnauthorizedException) throw err;
      throw new UnauthorizedException('Invalid or expired Google ID token');
    }

    const validIssuers = new Set([
      'accounts.google.com',
      'https://accounts.google.com',
    ]);
    if (!payload.iss || !validIssuers.has(payload.iss)) {
      throw new UnauthorizedException('Untrusted Google token issuer');
    }
    const audList = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
    if (!audList.includes(googleClientId)) {
      throw new UnauthorizedException('Google token audience mismatch');
    }
    if (payload.email_verified !== true || !payload.email || !payload.sub) {
      throw new UnauthorizedException('Google account email must be verified');
    }

    const googleId = payload.sub.trim();
    const email = payload.email.trim().toLowerCase();
    const fallbackName = email.split('@')[0] || 'NutriAI Athlete';
    const displayName = (payload.name?.trim() || fallbackName).slice(0, 100);

    const { user, isNewUser } = await this.prisma.$transaction(async (tx) => {
      let existing = await tx.user.findUnique({ where: { googleId } });
      if (!existing) {
        existing = await tx.user.findFirst({
          where: { email: { equals: email, mode: 'insensitive' } },
        });
      }

      if (existing) {
        if (existing.deletedAt !== null) {
          throw new UnauthorizedException('Account is inactive or deleted');
        }
        if (existing.googleId && existing.googleId !== googleId) {
          throw new UnauthorizedException(
            'Google account mismatch for this email',
          );
        }
        if (!existing.googleId) {
          existing = await tx.user.update({
            where: { id: existing.id },
            data: { googleId },
          });
        }
        return { user: existing, isNewUser: false };
      }

      const created = await tx.user.create({
        data: {
          email,
          name: displayName,
          googleId,
          passwordHash: null,
          authProvider: AuthProvider.GOOGLE,
          role: UserRole.USER,
          planTier: PlanTier.FREE,
        },
      });
      return { user: created, isNewUser: true };
    });

    return this.issueVerificationChallenge({
      user,
      purpose: isNewUser
        ? VerificationPurpose.GOOGLE_SIGNUP
        : VerificationPurpose.GOOGLE_SIGNIN,
      isNewUser,
    });
  }

  async verifyChallenge(
    dto: VerifyChallengeDto,
    clientMeta?: ClientMetadata,
  ) {
    const challenge = await this.prisma.authVerificationChallenge.findUnique({
      where: { id: dto.challengeId },
      include: {
        user: {
          include: {
            profile: { select: { onboardingCompletedAt: true } },
          },
        },
      },
    });

    if (!challenge || !challenge.user || challenge.user.deletedAt !== null) {
      throw new UnauthorizedException({
        code: 'CHALLENGE_NOT_FOUND',
        message: 'Verification challenge is invalid or no longer active.',
      });
    }

    if (challenge.consumedAt !== null) {
      throw new UnauthorizedException({
        code: 'CHALLENGE_ALREADY_USED',
        message: 'Verification code has already been used.',
      });
    }

    const now = new Date();
    if (challenge.expiresAt.getTime() <= now.getTime()) {
      throw new UnauthorizedException({
        code: 'CHALLENGE_EXPIRED',
        message: 'Verification code has expired. Please request a new code.',
      });
    }

    if (challenge.attempts >= challenge.maxAttempts) {
      throw new UnauthorizedException({
        code: 'CHALLENGE_MAX_ATTEMPTS',
        message: 'Too many incorrect codes. Please request a new verification code.',
      });
    }

    const candidateHash = this.deriveOtpHash(dto.code.trim(), challenge.salt);
    const expectedBuf = Buffer.from(challenge.otpHash, 'hex');
    const candidateBuf = Buffer.from(candidateHash, 'hex');
    const matches =
      expectedBuf.length === candidateBuf.length &&
      crypto.timingSafeEqual(expectedBuf, candidateBuf);

    if (!matches) {
      const updated = await this.prisma.authVerificationChallenge.update({
        where: { id: challenge.id },
        data: { attempts: { increment: 1 } },
        select: { attempts: true, maxAttempts: true },
      });
      const remaining = Math.max(0, updated.maxAttempts - updated.attempts);
      throw new UnauthorizedException({
        code:
          remaining === 0
            ? 'CHALLENGE_MAX_ATTEMPTS'
            : 'INVALID_VERIFICATION_CODE',
        message:
          remaining === 0
            ? 'Too many incorrect codes. Please request a new verification code.'
            : `Incorrect verification code (${remaining} attempt(s) remaining).`,
        remainingAttempts: remaining,
      });
    }

    return this.prisma.$transaction(async (tx) => {
      const consumed = await tx.authVerificationChallenge.updateMany({
        where: {
          id: challenge.id,
          consumedAt: null,
          attempts: { lt: challenge.maxAttempts },
          expiresAt: { gt: now },
        },
        data: { consumedAt: now },
      });

      if (consumed.count === 0) {
        throw new UnauthorizedException({
          code: 'CHALLENGE_ALREADY_USED',
          message: 'Verification challenge has already been consumed or expired.',
        });
      }

      const updatedUser = await tx.user.update({
        where: { id: challenge.userId },
        data: {
          emailVerifiedAt: challenge.user.emailVerifiedAt ?? now,
          failedLoginAttempts: 0,
          lockedUntil: null,
        },
      });

      const tokens = await this.generateTokens(
        {
          id: updatedUser.id,
          email: updatedUser.email,
          role: updatedUser.role,
          planTier: updatedUser.planTier,
        },
        clientMeta,
        tx,
      );

      return {
        data: {
          ...tokens,
          isNewUser: challenge.isNewUser,
          purpose: challenge.purpose,
          user: this.formatAuthUser(
            updatedUser,
            challenge.user.profile?.onboardingCompletedAt?.toISOString() ?? null,
          ),
        },
      };
    });
  }

  async resendChallenge(dto: ResendChallengeDto) {
    const challenge = await this.prisma.authVerificationChallenge.findUnique({
      where: { id: dto.challengeId },
      include: { user: true },
    });

    if (!challenge || !challenge.user || challenge.user.deletedAt !== null) {
      throw new UnauthorizedException({
        code: 'CHALLENGE_NOT_FOUND',
        message: 'Verification challenge is invalid or expired.',
      });
    }

    if (challenge.consumedAt !== null) {
      throw new UnauthorizedException({
        code: 'CHALLENGE_ALREADY_USED',
        message: 'Verification challenge has already been verified.',
      });
    }

    if (challenge.resendCount >= CHALLENGE_MAX_RESENDS) {
      throw new HttpException(
        {
          code: 'CHALLENGE_RESEND_LIMIT',
          message: 'Maximum verification code resend limit reached. Start sign-in again.',
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const now = new Date();
    const elapsedMs = now.getTime() - challenge.lastSentAt.getTime();
    if (elapsedMs < CHALLENGE_RESEND_COOLDOWN_MS) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((CHALLENGE_RESEND_COOLDOWN_MS - elapsedMs) / 1000),
      );
      throw new HttpException(
        {
          code: 'RESEND_COOLDOWN_ACTIVE',
          message: `Please wait ${retryAfterSeconds}s before requesting another code.`,
          retryAfterSeconds,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const code = String(crypto.randomInt(100000, 1000000));
    const salt = crypto.randomBytes(16).toString('hex');
    const otpHash = this.deriveOtpHash(code, salt);
    const expiresAt = new Date(now.getTime() + CHALLENGE_TTL_MS);

    await this.prisma.authVerificationChallenge.update({
      where: { id: challenge.id },
      data: {
        otpHash,
        salt,
        attempts: 0,
        resendCount: { increment: 1 },
        lastSentAt: now,
        expiresAt,
      },
    });

    const delivery = await this.emailDeliveryService.sendVerificationOtp({
      to: challenge.email,
      name: challenge.user.name,
      code,
      purpose: challenge.purpose,
      ttlMinutes: 10,
    });

    return {
      data: {
        verificationRequired: true as const,
        challengeId: challenge.id,
        purpose: challenge.purpose,
        maskedEmail: maskEmailAddress(challenge.email),
        expiresAt: expiresAt.toISOString(),
        resendCooldownSeconds: Math.round(CHALLENGE_RESEND_COOLDOWN_MS / 1000),
        resendCount: challenge.resendCount + 1,
        deliveryChannel: delivery.channel,
        ...(delivery.devPreviewCode
          ? { devPreviewCode: delivery.devPreviewCode }
          : {}),
      },
    };
  }

  async refreshTokens(refreshToken: string, clientMeta?: ClientMetadata) {
    const tokenHash = crypto
      .createHash('sha256')
      .update(refreshToken)
      .digest('hex');

    return this.prisma.$transaction(async (tx) => {
      const rt = await tx.refreshToken.findUnique({
        where: { tokenHash },
        include: {
          user: {
            include: {
              profile: {
                select: { onboardingCompletedAt: true },
              },
            },
          },
        },
      });

      if (!rt) {
        throw new UnauthorizedException('Invalid refresh token');
      }

      if (!rt.user || rt.user.deletedAt !== null) {
        throw new UnauthorizedException('Account is inactive or deleted');
      }

      if (rt.revokedAt) {
        await tx.refreshToken.updateMany({
          where: { userId: rt.userId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
        throw new UnauthorizedException(
          'Refresh token reuse detected. All sessions revoked.',
        );
      }

      if (rt.expiresAt < new Date()) {
        throw new UnauthorizedException('Refresh token expired');
      }

      const revoked = await tx.refreshToken.updateMany({
        where: { id: rt.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });

      if (revoked.count === 0) {
        await tx.refreshToken.updateMany({
          where: { userId: rt.userId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
        throw new UnauthorizedException(
          'Refresh token reuse detected. All sessions revoked.',
        );
      }

      const tokens = await this.generateTokens(
        {
          id: rt.user.id,
          email: rt.user.email,
          role: rt.user.role,
          planTier: rt.user.planTier,
        },
        clientMeta,
        tx,
      );

      return {
        data: {
          ...tokens,
          user: this.formatAuthUser(
            rt.user,
            rt.user.profile?.onboardingCompletedAt?.toISOString() ?? null,
          ),
        },
      };
    });
  }

  async logout(userId: string, refreshToken: string) {
    const tokenHash = crypto
      .createHash('sha256')
      .update(refreshToken)
      .digest('hex');

    await this.prisma.refreshToken.updateMany({
      where: {
        tokenHash,
        userId,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });
  }

  async logoutAll(userId: string) {
    await this.prisma.refreshToken.updateMany({
      where: {
        userId,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });
  }
}
