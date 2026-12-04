import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import {
  formatUtcYyyyMmDd,
  parseStrictUtcCalendarDate,
} from '../common/utils/date.util';
import { MetabolicCalculator } from '../users/domain/metabolic-calculator';
import {
  computeMeasurementDeltaPair,
  computeRollingWeightTrend,
  convertInputLengthToCm,
  convertInputWeightToKg,
} from './domain/body-analytics';
import {
  sanitizeAndStripProgressImage,
  SIGNED_URL_DEFAULT_TTL_SECONDS,
  signPhotoReadToken,
  verifyPhotoReadToken,
} from './domain/image-sanitizer';
import { LocalPrivatePhotoStorageService } from './storage/local-private-photo-storage.service';
import {
  LogMeasurementDto,
  LogWeightDto,
  UploadProgressPhotoDto,
} from './dto/progress.dto';
import { ProgressPhotoAngle } from '@prisma/client';

@Injectable()
export class ProgressService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly photoStorage: LocalPrivatePhotoStorageService,
  ) {}

  private getSigningSecret(): string {
    const configured =
      process.env.PROGRESS_PHOTO_SIGNING_SECRET?.trim() ||
      process.env.JWT_ACCESS_SECRET?.trim() ||
      process.env.JWT_SECRET?.trim();
    if (!configured) {
      if (process.env.NODE_ENV === 'production') {
        throw new Error(
          'PROGRESS_PHOTO_SIGNING_SECRET or JWT_ACCESS_SECRET must be set in production',
        );
      }
      return 'nutriai-dev-progress-photo-signing-secret-do-not-use-in-prod';
    }
    return `nutriai-photo-key-v1:${configured}`;
  }

  async getOverview(userId: string) {
    const [weightRes, measurementsRes, photosCount, prCount, workoutsCount] =
      await Promise.all([
        this.getWeightTrend(userId, '30d'),
        this.getMeasurements(userId, 10),
        this.prisma.progressPhoto.count({ where: { userId } }),
        this.prisma.personalRecord.count({ where: { userId } }),
        this.prisma.workoutSession.count({
          where: { userId, status: 'COMPLETED' },
        }),
      ]);

    return {
      weightSummary: {
        count: weightRes.count,
        hasSufficientTrendData: weightRes.hasSufficientTrendData,
        latestWeightKg: weightRes.latestWeightKg,
        rolling7dAvgKg: weightRes.rolling7dAvgKg,
        weeklyRateKg: weightRes.weeklyRateKg,
      },
      measurementSummary: {
        count: measurementsRes.count,
        hasSufficientData: measurementsRes.hasSufficientData,
        latestWaistCm: measurementsRes.latest?.waistCm ?? null,
        waistDeltaCm: measurementsRes.deltasFromBaseline?.waistCm ?? null,
      },
      photosCount,
      personalRecordsCount: prCount,
      completedWorkoutsCount: workoutsCount,
    };
  }

  async getWeightTrend(
    userId: string,
    range: '7d' | '30d' | '90d' | 'all' = '30d',
  ) {
    let gteDate: Date | undefined;
    if (range !== 'all') {
      const days = range === '7d' ? 7 : range === '90d' ? 90 : 30;
      const start = parseStrictUtcCalendarDate();
      start.setUTCDate(start.getUTCDate() - (days - 1));
      gteDate = start;
    }

    const [logs, activeGoal] = await Promise.all([
      this.prisma.weightLog.findMany({
        where: {
          userId,
          ...(gteDate ? { date: { gte: gteDate } } : {}),
        },
        orderBy: { date: 'asc' },
      }),
      this.prisma.transformationGoal.findFirst({
        where: { userId, isActive: true },
        orderBy: { createdAt: 'desc' },
        select: { goalType: true, targetRateKgPerWeek: true },
      }),
    ]);

    const analysis = computeRollingWeightTrend(
      logs.map((l) => ({
        id: l.id,
        date: formatUtcYyyyMmDd(l.date),
        loggedAt: l.loggedAt.toISOString(),
        weightKg: l.weightKg,
        source: l.source,
        note: l.note ?? null,
      })),
    );

    return {
      range,
      unit: 'kg' as const,
      ...analysis,
      goalComparison: activeGoal
        ? {
            goalType: activeGoal.goalType,
            targetRateKgPerWeek: activeGoal.targetRateKgPerWeek,
          }
        : null,
    };
  }

  async logWeight(userId: string, dto: LogWeightDto) {
    const targetDate = parseStrictUtcCalendarDate(dto.date);
    const weightKg = convertInputWeightToKg(dto.weight, dto.weightUnit);

    if (weightKg < 20 || weightKg > 400) {
      throw new BadRequestException(
        'Normalized body weight must be between 20 and 400 kg',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const saved = await tx.weightLog.upsert({
        where: { userId_date: { userId, date: targetDate } },
        update: {
          weightKg,
          loggedAt: new Date(),
          source: dto.source ?? 'MANUAL',
          ...(dto.note !== undefined ? { note: dto.note.trim() } : {}),
        },
        create: {
          userId,
          date: targetDate,
          weightKg,
          source: dto.source ?? 'MANUAL',
          note: dto.note?.trim() ?? null,
        },
      });

      // Check if this entry is chronologically latest -> sync UserProfile.currentWeightKg
      const latest = await tx.weightLog.findFirst({
        where: { userId },
        orderBy: { date: 'desc' },
        select: { id: true, weightKg: true },
      });

      let syncedProfileWeight = false;
      if (latest?.id === saved.id) {
        const profile = await tx.userProfile.findUnique({
          where: { userId },
          select: { id: true },
        });
        if (profile) {
          await tx.userProfile.update({
            where: { userId },
            data: { currentWeightKg: saved.weightKg },
          });
          syncedProfileWeight = true;
        }
      }

      return {
        entry: {
          id: saved.id,
          date: formatUtcYyyyMmDd(saved.date),
          loggedAt: saved.loggedAt.toISOString(),
          weightKg: saved.weightKg,
          source: saved.source,
          note: saved.note ?? null,
        },
        syncedProfileWeight,
      };
    });
  }

  async deleteWeight(userId: string, weightLogId: string) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.weightLog.findUnique({
        where: { id: weightLogId },
        select: { id: true, userId: true },
      });
      if (!existing || existing.userId !== userId) {
        throw new NotFoundException('Weight log not found');
      }

      await tx.weightLog.delete({ where: { id: weightLogId } });

      const remainingLatest = await tx.weightLog.findFirst({
        where: { userId },
        orderBy: { date: 'desc' },
        select: { weightKg: true },
      });

      if (remainingLatest) {
        await tx.userProfile.updateMany({
          where: { userId },
          data: { currentWeightKg: remainingLatest.weightKg },
        });
      }

      return { deleted: true, id: weightLogId };
    });
  }

  async getMeasurements(userId: string, limit = 20) {
    const items = await this.prisma.bodyMeasurement.findMany({
      where: { userId },
      orderBy: { measuredAt: 'desc' },
      take: limit,
    });

    const latest = items[0] ?? null;
    const previous = items[1] ?? null;
    const baseline = items.length >= 2 ? items[items.length - 1] : null;

    return {
      count: items.length,
      hasSufficientData: items.length >= 2,
      message:
        items.length < 2
          ? 'Record at least 2 body measurements to compare circumference changes.'
          : null,
      latest,
      baseline,
      deltasFromPrevious: computeMeasurementDeltaPair(latest, previous),
      deltasFromBaseline: computeMeasurementDeltaPair(latest, baseline),
      items: items.map((m) => ({
        ...m,
        measuredAt: m.measuredAt.toISOString(),
        disclaimer:
          m.estimatedBodyFatPct !== null && m.estimationMethod
            ? `Estimated body fat (±${(m.uncertaintyPct ?? 3.5).toFixed(1)}% via ${m.estimationMethod}) — not a clinical DEXA measurement.`
            : null,
      })),
    };
  }

  async logMeasurement(userId: string, dto: LogMeasurementDto) {
    const measuredAt = dto.measuredAt
      ? parseStrictUtcCalendarDate(dto.measuredAt)
      : new Date();

    const toCm = (v?: number) =>
      v !== undefined ? convertInputLengthToCm(v, dto.lengthUnit) : null;

    const waistCm = toCm(dto.waist);
    const chestCm = toCm(dto.chest);
    const shouldersCm = toCm(dto.shoulders);
    const armsCm = toCm(dto.arms);
    const thighsCm = toCm(dto.thighs);
    const hipsCm = toCm(dto.hips);
    const neckCm = toCm(dto.neck);

    const hasAnyValue = [
      waistCm,
      chestCm,
      shouldersCm,
      armsCm,
      thighsCm,
      hipsCm,
      neckCm,
      dto.estimatedBodyFatPct ?? null,
    ].some((v) => v !== null);

    if (!hasAnyValue) {
      throw new BadRequestException(
        'Provide at least one body measurement or body-fat value',
      );
    }

    const cmRanges: Array<[string, number | null, number, number]> = [
      ['waistCm', waistCm, 40, 200],
      ['chestCm', chestCm, 50, 200],
      ['shouldersCm', shouldersCm, 60, 200],
      ['armsCm', armsCm, 15, 80],
      ['thighsCm', thighsCm, 25, 120],
      ['hipsCm', hipsCm, 50, 200],
      ['neckCm', neckCm, 25, 70],
    ];
    for (const [field, value, minCm, maxCm] of cmRanges) {
      if (value !== null && (value < minCm || value > maxCm)) {
        throw new BadRequestException(
          `Normalized ${field} must be between ${minCm} and ${maxCm} cm`,
        );
      }
    }

    const profile = await this.prisma.userProfile.findUnique({
      where: { userId },
      select: { sex: true, heightCm: true },
    });

    const bfEstimate = MetabolicCalculator.resolveBodyFatEstimate(
      profile?.sex ?? null,
      profile?.heightCm ?? 170,
      {
        waistCm,
        chestCm,
        shouldersCm,
        armsCm,
        thighsCm,
        hipsCm,
        neckCm,
        estimatedBodyFatPct: dto.estimatedBodyFatPct ?? null,
        estimationMethod: dto.estimationMethod ?? null,
      },
    );

    const created = await this.prisma.bodyMeasurement.create({
      data: {
        userId,
        measuredAt,
        waistCm,
        chestCm,
        shouldersCm,
        armsCm,
        thighsCm,
        hipsCm,
        neckCm,
        estimatedBodyFatPct: bfEstimate?.estimatedBodyFatPct ?? null,
        estimationMethod: bfEstimate?.estimationMethod ?? null,
        uncertaintyPct: bfEstimate?.uncertaintyPct ?? null,
      },
    });

    return {
      measurement: {
        ...created,
        measuredAt: created.measuredAt.toISOString(),
      },
      bodyFatEstimate: bfEstimate,
    };
  }

  async deleteMeasurement(userId: string, measurementId: string) {
    const existing = await this.prisma.bodyMeasurement.findUnique({
      where: { id: measurementId },
      select: { id: true, userId: true },
    });
    if (!existing || existing.userId !== userId) {
      throw new NotFoundException('Body measurement not found');
    }

    await this.prisma.bodyMeasurement.delete({ where: { id: measurementId } });
    return { deleted: true, id: measurementId };
  }

  async uploadProgressPhoto(
    userId: string,
    file: Express.Multer.File,
    dto: UploadProgressPhotoDto,
  ) {
    if (!file || !file.buffer) {
      throw new BadRequestException('Progress photo image file is required');
    }

    let sanitized;
    try {
      sanitized = sanitizeAndStripProgressImage(file.buffer, file.mimetype);
    } catch (err) {
      throw new BadRequestException(
        err instanceof Error ? err.message : 'Invalid progress photo file',
      );
    }

    const photoId = randomUUID();
    const takenDate = parseStrictUtcCalendarDate(dto.takenDate);
    // Strict server UUID storageKey; client originalname is completely ignored
    const storageKey = `progress/${userId}/${photoId}.${sanitized.extension}`;

    await this.photoStorage.putObject(storageKey, sanitized.cleanBuffer);

    try {
      const created = await this.prisma.progressPhoto.create({
        data: {
          id: photoId,
          userId,
          takenDate,
          angle: dto.angle,
          storageKey,
          mimeType: sanitized.mimeType,
          sizeBytes: sanitized.cleanBuffer.byteLength,
          sha256: sanitized.sha256,
          exifStripped: true,
          lightingNote: dto.lightingNote?.trim() ?? null,
          poseNote: dto.poseNote?.trim() ?? null,
          isFastedMorning: Boolean(dto.isFastedMorning),
        },
      });

      const signed = signPhotoReadToken({
        photoId: created.id,
        userId,
        storageKey: created.storageKey,
        secret: this.getSigningSecret(),
        ttlSeconds: SIGNED_URL_DEFAULT_TTL_SECONDS,
      });

      return {
        photo: {
          id: created.id,
          takenDate: formatUtcYyyyMmDd(created.takenDate),
          angle: created.angle,
          mimeType: created.mimeType,
          sizeBytes: created.sizeBytes,
          exifStripped: created.exifStripped,
          lightingNote: created.lightingNote ?? null,
          poseNote: created.poseNote ?? null,
          isFastedMorning: created.isFastedMorning,
          signedUrl: signed.signedUrl,
          expiresAt: new Date(signed.expires * 1000).toISOString(),
        },
        strippedBytesCount: sanitized.strippedBytesCount,
      };
    } catch (err) {
      await this.photoStorage.deleteObject(storageKey).catch(() => undefined);
      throw err;
    }
  }

  async listProgressPhotos(userId: string, angle?: ProgressPhotoAngle) {
    const photos = await this.prisma.progressPhoto.findMany({
      where: {
        userId,
        ...(angle ? { angle } : {}),
      },
      orderBy: [{ takenDate: 'desc' }, { createdAt: 'desc' }],
      take: 60,
    });

    const secret = this.getSigningSecret();
    return {
      items: photos.map((p) => {
        const signed = signPhotoReadToken({
          photoId: p.id,
          userId,
          storageKey: p.storageKey,
          secret,
          ttlSeconds: SIGNED_URL_DEFAULT_TTL_SECONDS,
        });
        return {
          id: p.id,
          takenDate: formatUtcYyyyMmDd(p.takenDate),
          angle: p.angle,
          mimeType: p.mimeType,
          sizeBytes: p.sizeBytes,
          exifStripped: p.exifStripped,
          lightingNote: p.lightingNote ?? null,
          poseNote: p.poseNote ?? null,
          isFastedMorning: p.isFastedMorning,
          signedUrl: signed.signedUrl,
          expiresAt: new Date(signed.expires * 1000).toISOString(),
        };
      }),
    };
  }

  async getSignedPhotoFile(
    userId: string,
    photoId: string,
    expires: number,
    sig: string,
  ) {
    const photo = await this.prisma.progressPhoto.findUnique({
      where: { id: photoId },
    });

    if (!photo || photo.userId !== userId) {
      throw new NotFoundException('Progress photo not found');
    }

    const verification = verifyPhotoReadToken({
      photoId: photo.id,
      userId,
      storageKey: photo.storageKey,
      expires,
      sig,
      secret: this.getSigningSecret(),
    });

    if (!verification.valid) {
      throw new ForbiddenException(
        verification.reason === 'EXPIRED'
          ? 'Signed photo URL has expired; refresh photo gallery to obtain a new URL'
          : 'Invalid signed photo URL signature',
      );
    }

    const buffer = await this.photoStorage.getObject(photo.storageKey);
    const ext =
      photo.mimeType === 'image/png'
        ? 'png'
        : photo.mimeType === 'image/webp'
          ? 'webp'
          : 'jpg';

    return {
      buffer,
      mimeType: photo.mimeType,
      filename: `progress-${formatUtcYyyyMmDd(photo.takenDate)}-${photo.angle.toLowerCase()}.${ext}`,
    };
  }

  async deleteProgressPhoto(userId: string, photoId: string) {
    const existing = await this.prisma.progressPhoto.findUnique({
      where: { id: photoId },
    });

    if (!existing || existing.userId !== userId) {
      throw new NotFoundException('Progress photo not found');
    }

    await this.prisma.progressPhoto.delete({ where: { id: photoId } });
    await this.photoStorage.deleteObject(existing.storageKey);
    return { deleted: true, id: photoId };
  }
}
