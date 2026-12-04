import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
  ServiceUnavailableException,
} from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import {
  ActivitySource,
  CardioActivityType,
  CardioIntensity,
  WearableConnectionStatus,
  WearableProvider,
} from '@prisma/client';
import { ActivityService } from '../activity/activity.service';
import { PrismaService } from '../prisma/prisma.service';
import { ProgressService } from '../progress/progress.service';
import {
  decryptWearableToken,
  encryptWearableToken,
  parseWearableCsvPayload,
  sanitizeCsvTextField,
  WEARABLE_PROVIDER_CAPABILITIES,
} from './domain/wearable-crypto-and-csv';
import {
  ConfigureWearableConnectionDto,
  ConnectGoogleFitDto,
  ImportWearableDataDto,
  SyncGoogleFitDto,
  WearableCardioSessionItemDto,
  WearableDailyActivityItemDto,
  WearableWeightEntryItemDto,
} from './dto/wearables.dto';
import type { GoogleFitClient } from './google-fit.client';

@Injectable()
export class WearablesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activityService: ActivityService,
    private readonly progressService: ProgressService,
    @Optional()
    @Inject('GOOGLE_FIT_CLIENT')
    private readonly googleFitClient?: GoogleFitClient,
  ) {}

  async listConnections(userId: string) {
    const [connections, syncLogs] = await Promise.all([
      this.prisma.wearableConnection.findMany({
        where: { userId },
        select: {
          id: true,
          provider: true,
          status: true,
          deviceLabel: true,
          scopes: true,
          accessTokenEnc: true,
          lastSyncedAt: true,
          lastSyncStatus: true,
          createdAt: true,
          updatedAt: true,
        },
        orderBy: { provider: 'asc' },
      }),
      this.prisma.wearableSyncLog.findMany({
        where: { userId },
        orderBy: { syncedAt: 'desc' },
        take: 10,
        select: {
          id: true,
          provider: true,
          importFormat: true,
          recordsReceived: true,
          importedCount: true,
          dedupedCount: true,
          overlappedCount: true,
          failedCount: true,
          status: true,
          syncedAt: true,
        },
      }),
    ]);

    return {
      pwaDisclosure:
        'Browser PWAs cannot read native iOS HealthKit or Android Health Connect IPC directly. Export your wearable JSON or CSV bundle and import it here with automatic duplicate protection.',
      providers: WEARABLE_PROVIDER_CAPABILITIES,
      connections: connections.map(({ accessTokenEnc, ...safeConn }) => ({
        ...safeConn,
        hasCredentialsConfigured: Boolean(accessTokenEnc),
        lastSyncedAt: safeConn.lastSyncedAt
          ? safeConn.lastSyncedAt.toISOString()
          : null,
        createdAt: safeConn.createdAt.toISOString(),
        updatedAt: safeConn.updatedAt.toISOString(),
      })),
      recentSyncLogs: syncLogs.map((l) => ({
        ...l,
        syncedAt: l.syncedAt.toISOString(),
      })),
    };
  }

  async configureConnection(
    userId: string,
    dto: ConfigureWearableConnectionDto,
  ) {
    const encryptedToken = dto.syncToken
      ? encryptWearableToken(dto.syncToken)
      : undefined;

    const saved = await this.prisma.wearableConnection.upsert({
      where: { userId_provider: { userId, provider: dto.provider } },
      create: {
        userId,
        provider: dto.provider,
        status: dto.status ?? WearableConnectionStatus.CONNECTED,
        deviceLabel: dto.deviceLabel?.trim() || null,
        scopes: dto.scopes ?? ['STEPS', 'CARDIO', 'WEIGHT'],
        ...(encryptedToken ? { accessTokenEnc: encryptedToken } : {}),
      },
      update: {
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.deviceLabel !== undefined
          ? { deviceLabel: dto.deviceLabel.trim() || null }
          : {}),
        ...(dto.scopes !== undefined ? { scopes: dto.scopes } : {}),
        ...(encryptedToken ? { accessTokenEnc: encryptedToken } : {}),
      },
      select: {
        id: true,
        provider: true,
        status: true,
        deviceLabel: true,
        scopes: true,
        lastSyncedAt: true,
        lastSyncStatus: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return {
      ...saved,
      lastSyncedAt: saved.lastSyncedAt ? saved.lastSyncedAt.toISOString() : null,
      createdAt: saved.createdAt.toISOString(),
      updatedAt: saved.updatedAt.toISOString(),
    };
  }

  async deleteConnection(userId: string, provider: WearableProvider) {
    const existing = await this.prisma.wearableConnection.findUnique({
      where: { userId_provider: { userId, provider } },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException('Wearable connection not found');
    }

    await this.prisma.wearableConnection.deleteMany({
      where: { userId, provider },
    });

    return { deleted: true, provider };
  }

  async importData(userId: string, dto: ImportWearableDataDto) {
    const format = dto.format ?? 'JSON';
    let dailyActivity = dto.dailyActivity ?? [];
    let cardioSessions: Array<any> = dto.cardioSessions ?? [];
    let weightEntries = dto.weightEntries ?? [];

    if (format === 'CSV') {
      if (!dto.csvPayload || dto.csvPayload.trim().length === 0) {
        throw new BadRequestException('csvPayload is required when format is CSV');
      }
      const parsed = parseWearableCsvPayload(dto.csvPayload);
      dailyActivity = parsed.dailyActivity;
      cardioSessions = parsed.cardioSessions;
      weightEntries = parsed.weightEntries;
    }

    const totalReceived =
      dailyActivity.length + cardioSessions.length + weightEntries.length;

    if (totalReceived === 0) {
      throw new BadRequestException(
        'Import batch must contain at least 1 step, cardio, or weight record',
      );
    }
    if (totalReceived > 500) {
      throw new BadRequestException(
        'Import batch cannot exceed 500 total records',
      );
    }

    let connection = await this.prisma.wearableConnection.findUnique({
      where: { userId_provider: { userId, provider: dto.provider } },
    });

    if (connection && connection.status === WearableConnectionStatus.PAUSED) {
      throw new ConflictException({
        code: 'WEARABLE_CONNECTION_PAUSED',
        message: `Wearable connection for ${dto.provider} is currently paused.`,
      });
    }

    if (!connection) {
      connection = await this.prisma.wearableConnection.create({
        data: {
          userId,
          provider: dto.provider,
          status: WearableConnectionStatus.CONNECTED,
        },
      });
    }

    const activitySource = dto.provider as ActivitySource;
    let importedCount = 0;
    let dedupedCount = 0;
    let overlappedCount = 0;
    let failedCount = 0;
    const errors: Array<{ stream: string; index: number; message: string }> = [];

    const validateCsvRow = <T extends object>(cls: new () => T, raw: unknown): string | null => {
      const instance = plainToInstance(cls, raw);
      const issues = validateSync(instance, { whitelist: true, forbidNonWhitelisted: true });
      if (issues.length > 0) {
        const firstConstraints = issues[0].constraints
          ? Object.values(issues[0].constraints).join(', ')
          : 'Invalid field bounds';
        return firstConstraints;
      }
      return null;
    };

    for (let i = 0; i < dailyActivity.length; i += 1) {
      const item = dailyActivity[i];
      if (format === 'CSV') {
        const err = validateCsvRow(WearableDailyActivityItemDto, item);
        if (err) {
          failedCount += 1;
          errors.push({ stream: 'dailyActivity', index: i, message: err });
          continue;
        }
      }
      try {
        await this.activityService.upsertDailyActivity(userId, {
          date: item.date,
          steps: item.steps,
          activeMinutes: item.activeMinutes,
          distanceKm: item.distanceKm,
          estimatedActiveKcal: item.estimatedActiveKcal,
          includesCardioBurn: item.includesCardioBurn,
          source: activitySource,
          externalHash: item.externalHash,
        });
        importedCount += 1;
      } catch (err) {
        const res = err instanceof ConflictException ? err.getResponse() : null;
        const code =
          typeof res === 'object' && res !== null && 'code' in res
            ? String((res as { code: unknown }).code)
            : '';
        if (code === 'DUPLICATE_ACTIVITY_HASH') {
          dedupedCount += 1;
        } else {
          failedCount += 1;
          errors.push({
            stream: 'dailyActivity',
            index: i,
            message: err instanceof Error ? err.message : 'Failed to import daily activity',
          });
        }
      }
    }

    for (let i = 0; i < cardioSessions.length; i += 1) {
      const item = cardioSessions[i];
      if (format === 'CSV') {
        const err = validateCsvRow(WearableCardioSessionItemDto, item);
        if (err) {
          failedCount += 1;
          errors.push({ stream: 'cardioSessions', index: i, message: err });
          continue;
        }
      }
      try {
        await this.activityService.logCardioSession(userId, {
          activityType: item.activityType as CardioActivityType,
          intensity: item.intensity as CardioIntensity | undefined,
          startedAt: item.startedAt,
          endedAt: item.endedAt,
          distanceKm: item.distanceKm,
          avgHeartRateBpm: item.avgHeartRateBpm,
          caloriesBurnedOverride: item.caloriesBurnedOverride,
          source: activitySource,
          externalHash: item.externalHash,
          allowOverlapOverride: item.allowOverlapOverride,
        });
        importedCount += 1;
      } catch (err) {
        if (err instanceof ConflictException) {
          const res = err.getResponse();
          const code =
            typeof res === 'object' && res !== null && 'code' in res
              ? String((res as { code: unknown }).code)
              : '';
          if (code === 'CARDIO_WINDOW_OVERLAP') {
            overlappedCount += 1;
          } else {
            dedupedCount += 1;
          }
        } else {
          failedCount += 1;
          errors.push({
            stream: 'cardioSessions',
            index: i,
            message: err instanceof Error ? err.message : 'Failed to import cardio session',
          });
        }
      }
    }

    for (let i = 0; i < weightEntries.length; i += 1) {
      const item = weightEntries[i];
      if (format === 'CSV') {
        const err = validateCsvRow(WearableWeightEntryItemDto, item);
        if (err) {
          failedCount += 1;
          errors.push({ stream: 'weightEntries', index: i, message: err });
          continue;
        }
      }
      try {
        await this.progressService.logWeight(userId, {
          date: item.date,
          weight: item.weight,
          weightUnit: item.weightUnit ?? 'KG',
          source: activitySource,
          note: sanitizeCsvTextField(item.note),
        });
        importedCount += 1;
      } catch (err) {
        failedCount += 1;
        errors.push({
          stream: 'weightEntries',
          index: i,
          message: err instanceof Error ? err.message : 'Failed to import weight entry',
        });
      }
    }

    const syncStatus =
      failedCount === 0
        ? 'SUCCESS'
        : importedCount + dedupedCount + overlappedCount > 0
          ? 'PARTIAL'
          : 'FAILED';

    const syncedAt = new Date();
    const syncLog = await this.prisma.wearableSyncLog.create({
      data: {
        userId,
        connectionId: connection.id,
        provider: dto.provider,
        importFormat: format,
        recordsReceived: totalReceived,
        importedCount,
        dedupedCount,
        overlappedCount,
        failedCount,
        status: syncStatus,
        summary: {
          dailyActivityCount: dailyActivity.length,
          cardioSessionsCount: cardioSessions.length,
          weightEntriesCount: weightEntries.length,
        },
        errorMessage: errors.length > 0 ? errors[0].message.slice(0, 240) : null,
        syncedAt,
      },
    });

    await this.prisma.wearableConnection.update({
      where: { id: connection.id },
      data: {
        lastSyncedAt: syncedAt,
        lastSyncStatus: syncStatus,
      },
    });

    return {
      syncLogId: syncLog.id,
      provider: dto.provider,
      format,
      status: syncStatus,
      counts: {
        received: totalReceived,
        imported: importedCount,
        deduped: dedupedCount,
        overlapped: overlappedCount,
        failed: failedCount,
      },
      errors: errors.slice(0, 20),
      syncedAt: syncedAt.toISOString(),
    };
  }

  async getGoogleFitStatus(userId: string) {
    const conn = await this.prisma.wearableConnection.findUnique({
      where: { userId_provider: { userId, provider: WearableProvider.GOOGLE_FIT } },
      select: {
        id: true,
        status: true,
        deviceLabel: true,
        scopes: true,
        accessTokenEnc: true,
        refreshTokenEnc: true,
        tokenExpiresAt: true,
        lastSyncedAt: true,
        lastSyncStatus: true,
        updatedAt: true,
      },
    });

    const configured = this.googleFitClient?.isOAuthConfigured() ?? false;
    return {
      configured,
      connected: Boolean(conn && conn.status === WearableConnectionStatus.CONNECTED && conn.accessTokenEnc),
      status: conn?.status ?? 'DISCONNECTED',
      deviceLabel: conn?.deviceLabel ?? null,
      scopes: conn?.scopes ?? ['STEPS'],
      hasRefreshToken: Boolean(conn?.refreshTokenEnc),
      tokenExpiresAt: conn?.tokenExpiresAt ? conn.tokenExpiresAt.toISOString() : null,
      lastSyncedAt: conn?.lastSyncedAt ? conn.lastSyncedAt.toISOString() : null,
      lastSyncStatus: conn?.lastSyncStatus ?? null,
    };
  }

  async connectGoogleFit(userId: string, dto: ConnectGoogleFitDto) {
    const accessTokenEnc = encryptWearableToken(dto.accessToken);
    const refreshTokenEnc = dto.refreshToken
      ? encryptWearableToken(dto.refreshToken)
      : undefined;
    const tokenExpiresAt = dto.expiresIn
      ? new Date(Date.now() + dto.expiresIn * 1000)
      : new Date(Date.now() + 3500 * 1000);

    const saved = await this.prisma.wearableConnection.upsert({
      where: { userId_provider: { userId, provider: WearableProvider.GOOGLE_FIT } },
      create: {
        userId,
        provider: WearableProvider.GOOGLE_FIT,
        status: WearableConnectionStatus.CONNECTED,
        deviceLabel: dto.deviceLabel?.trim() || 'Google Fit',
        scopes: ['STEPS'],
        accessTokenEnc,
        ...(refreshTokenEnc ? { refreshTokenEnc } : {}),
        tokenExpiresAt,
      },
      update: {
        status: WearableConnectionStatus.CONNECTED,
        deviceLabel: dto.deviceLabel?.trim() || 'Google Fit',
        scopes: ['STEPS'],
        accessTokenEnc,
        ...(refreshTokenEnc ? { refreshTokenEnc } : {}),
        tokenExpiresAt,
      },
      select: {
        id: true,
        provider: true,
        status: true,
        deviceLabel: true,
        scopes: true,
        tokenExpiresAt: true,
        lastSyncedAt: true,
        lastSyncStatus: true,
        updatedAt: true,
      },
    });

    return {
      ...saved,
      connected: true,
      tokenExpiresAt: saved.tokenExpiresAt ? saved.tokenExpiresAt.toISOString() : null,
      lastSyncedAt: saved.lastSyncedAt ? saved.lastSyncedAt.toISOString() : null,
      updatedAt: saved.updatedAt.toISOString(),
    };
  }

  async syncGoogleFitSteps(userId: string, dto: SyncGoogleFitDto) {
    if (!this.googleFitClient) {
      throw new ServiceUnavailableException({
        code: 'GOOGLE_FIT_NOT_CONFIGURED',
        message: 'Google Fit client is unavailable on this server.',
      });
    }

    const conn = await this.prisma.wearableConnection.findUnique({
      where: { userId_provider: { userId, provider: WearableProvider.GOOGLE_FIT } },
    });

    if (!conn || !conn.accessTokenEnc || conn.status === WearableConnectionStatus.DISCONNECTED) {
      throw new NotFoundException({
        code: 'GOOGLE_FIT_NOT_CONNECTED',
        message: 'Connect your Google Fit account first before syncing steps.',
      });
    }

    if (conn.status === WearableConnectionStatus.PAUSED) {
      throw new ConflictException({
        code: 'WEARABLE_CONNECTION_PAUSED',
        message: 'Google Fit sync connection is currently paused.',
      });
    }

    const endDay = dto.endDate ? new Date(`${dto.endDate}T23:59:59.999Z`) : new Date();
    if (Number.isNaN(endDay.getTime())) {
      throw new BadRequestException('Invalid endDate');
    }
    const endUtcMidnight = Date.UTC(
      endDay.getUTCFullYear(),
      endDay.getUTCMonth(),
      endDay.getUTCDate(),
      23,
      59,
      59,
      999,
    );

    let startUtcMidnight: number;
    if (dto.startDate) {
      const startDay = new Date(`${dto.startDate}T00:00:00.000Z`);
      if (Number.isNaN(startDay.getTime())) {
        throw new BadRequestException('Invalid startDate');
      }
      startUtcMidnight = Date.UTC(
        startDay.getUTCFullYear(),
        startDay.getUTCMonth(),
        startDay.getUTCDate(),
        0,
        0,
        0,
        0,
      );
    } else {
      startUtcMidnight = endUtcMidnight - 7 * 86400000 + 1;
    }

    if (endUtcMidnight < startUtcMidnight) {
      throw new BadRequestException('endDate must be on or after startDate');
    }
    if (endUtcMidnight - startUtcMidnight > 31 * 86400000) {
      throw new BadRequestException('Google Fit sync range cannot exceed 31 days');
    }

    let accessToken = decryptWearableToken(conn.accessTokenEnc);
    const needsRefresh =
      conn.tokenExpiresAt && conn.tokenExpiresAt.getTime() <= Date.now() + 60_000;

    const refreshStoredToken = async (): Promise<string> => {
      if (!conn.refreshTokenEnc) {
        throw new ServiceUnavailableException({
          code: 'GOOGLE_FIT_REAUTH_REQUIRED',
          message: 'Google Fit token expired and no refresh token is stored. Reconnect Google Fit.',
        });
      }
      const plainRefresh = decryptWearableToken(conn.refreshTokenEnc);
      const refreshed = await this.googleFitClient!.refreshAccessToken(plainRefresh);
      const nextExpiresAt = new Date(Date.now() + refreshed.expiresIn * 1000);
      await this.prisma.wearableConnection.update({
        where: { id: conn.id },
        data: {
          accessTokenEnc: encryptWearableToken(refreshed.accessToken),
          ...(refreshed.refreshToken
            ? { refreshTokenEnc: encryptWearableToken(refreshed.refreshToken) }
            : {}),
          tokenExpiresAt: nextExpiresAt,
        },
      });
      return refreshed.accessToken;
    };

    if (needsRefresh) {
      accessToken = await refreshStoredToken();
    }

    let buckets;
    try {
      buckets = await this.googleFitClient.fetchDailyStepBuckets({
        accessToken,
        startTimeMillis: startUtcMidnight,
        endTimeMillis: endUtcMidnight,
      });
    } catch (err: any) {
      if (err?.statusCode === 401 && conn.refreshTokenEnc) {
        accessToken = await refreshStoredToken();
        buckets = await this.googleFitClient.fetchDailyStepBuckets({
          accessToken,
          startTimeMillis: startUtcMidnight,
          endTimeMillis: endUtcMidnight,
        });
      } else {
        throw err;
      }
    }

    let importedCount = 0;
    let dedupedCount = 0;
    let failedCount = 0;
    let latestDate: string | null = null;
    let latestSteps: number | null = null;

    for (const bucket of buckets) {
      const externalHash = `gfit:${bucket.date}:${bucket.steps}`;
      try {
        await this.activityService.upsertDailyActivity(userId, {
          date: bucket.date,
          steps: bucket.steps,
          source: ActivitySource.GOOGLE_FIT,
          externalHash,
          notes: 'WEARABLE_SYNC',
        });
        importedCount += 1;
        if (!latestDate || bucket.date >= latestDate) {
          latestDate = bucket.date;
          latestSteps = bucket.steps;
        }
      } catch (err) {
        const res = err instanceof ConflictException ? err.getResponse() : null;
        const code =
          typeof res === 'object' && res !== null && 'code' in res
            ? String((res as { code: unknown }).code)
            : '';
        if (code === 'DUPLICATE_ACTIVITY_HASH') {
          dedupedCount += 1;
        } else {
          failedCount += 1;
        }
      }
    }

    const status =
      failedCount === 0
        ? 'SUCCESS'
        : importedCount + dedupedCount > 0
          ? 'PARTIAL'
          : 'FAILED';
    const syncedAt = new Date();

    const syncLog = await this.prisma.wearableSyncLog.create({
      data: {
        userId,
        connectionId: conn.id,
        provider: WearableProvider.GOOGLE_FIT,
        importFormat: 'API_SYNC',
        recordsReceived: buckets.length,
        importedCount,
        dedupedCount,
        overlappedCount: 0,
        failedCount,
        status,
        summary: {
          bucketsCount: buckets.length,
          latestDate,
          latestSteps,
        },
        syncedAt,
      },
    });

    await this.prisma.wearableConnection.update({
      where: { id: conn.id },
      data: {
        lastSyncedAt: syncedAt,
        lastSyncStatus: status,
      },
    });

    return {
      syncLogId: syncLog.id,
      provider: WearableProvider.GOOGLE_FIT,
      format: 'API_SYNC',
      status,
      counts: {
        received: buckets.length,
        imported: importedCount,
        deduped: dedupedCount,
        overlapped: 0,
        failed: failedCount,
      },
      latestDate,
      latestSteps,
      syncedAt: syncedAt.toISOString(),
    };
  }
}
