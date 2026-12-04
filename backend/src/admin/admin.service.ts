import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { FoodCuisine, Prisma, TrainingEnvironment } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  AdminAiUsageQueryDto,
  AdminAuditLogsQueryDto,
  AdminCreateExerciseDto,
  AdminCreateFoodDto,
  AdminExercisesQueryDto,
  AdminFoodsQueryDto,
  AdminUpdateExerciseDto,
  AdminUpdateFoodDto,
  AdminUpdateUserDto,
  AdminUsersQueryDto,
} from './dto/admin.dto';

export interface AdminActor {
  id: string;
  email: string;
}

function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!domain) return '***';
  const head = local.slice(0, Math.min(2, local.length));
  return `${head}***@${domain}`;
}

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  private async recordAudit(
    actor: AdminActor,
    params: {
      action: string;
      targetType: 'USER' | 'FOOD_CATALOG' | 'EXERCISE_CATALOG' | 'SYSTEM';
      targetId: string;
      summary: string;
      metadata?: Record<string, unknown>;
    },
    tx: Prisma.TransactionClient | PrismaService = this.prisma,
  ) {
    await tx.adminAuditLog.create({
      data: {
        actorUserId: actor.id,
        actorEmail: actor.email,
        action: params.action,
        targetType: params.targetType,
        targetId: params.targetId,
        summary: params.summary.slice(0, 240),
        metadata: params.metadata
          ? (params.metadata as Prisma.InputJsonValue)
          : Prisma.JsonNull,
      },
    });
  }

  async getOverview() {
    const now = new Date();
    const since24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const since7d = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const since30d = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const [
      totalUsers,
      deletedUsers,
      proUsers,
      adminUsers,
      globalFoodsCount,
      customFoodsCount,
      globalExercisesCount,
      customExercisesCount,
      ai24hAgg,
      ai30dAgg,
      wearableSyncs7d,
      recentAuditCount,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.user.count({ where: { deletedAt: { not: null } } }),
      this.prisma.user.count({ where: { planTier: 'PRO', deletedAt: null } }),
      this.prisma.user.count({ where: { role: 'ADMIN', deletedAt: null } }),
      this.prisma.foodCatalogItem.count({ where: { createdByUserId: null } }),
      this.prisma.foodCatalogItem.count({ where: { createdByUserId: { not: null } } }),
      this.prisma.exerciseCatalogItem.count({ where: { createdByUserId: null } }),
      this.prisma.exerciseCatalogItem.count({
        where: { createdByUserId: { not: null } },
      }),
      this.prisma.aiUsageLog.aggregate({
        where: { createdAt: { gte: since24h } },
        _count: { id: true },
        _sum: { estimatedCostUsd: true },
      }),
      this.prisma.aiUsageLog.aggregate({
        where: { createdAt: { gte: since30d } },
        _count: { id: true },
        _sum: {
          promptTokens: true,
          responseTokens: true,
          estimatedCostUsd: true,
        },
      }),
      this.prisma.wearableSyncLog.count({
        where: { syncedAt: { gte: since7d } },
      }),
      this.prisma.adminAuditLog.count(),
    ]);

    await this.prisma.$queryRaw`SELECT 1`;

    return {
      databaseStatus: 'connected',
      uptimeSeconds: Math.floor(process.uptime()),
      users: {
        total: totalUsers,
        active: Math.max(0, totalUsers - deletedUsers),
        deleted: deletedUsers,
        pro: proUsers,
        admin: adminUsers,
      },
      catalogs: {
        globalFoods: globalFoodsCount,
        customFoods: customFoodsCount,
        globalExercises: globalExercisesCount,
        customExercises: customExercisesCount,
      },
      aiTelemetry: {
        requests24h: ai24hAgg._count.id,
        cost24hUsd: Math.round((ai24hAgg._sum.estimatedCostUsd ?? 0) * 1e6) / 1e6,
        requests30d: ai30dAgg._count.id,
        promptTokens30d: ai30dAgg._sum.promptTokens ?? 0,
        responseTokens30d: ai30dAgg._sum.responseTokens ?? 0,
        cost30dUsd: Math.round((ai30dAgg._sum.estimatedCostUsd ?? 0) * 1e6) / 1e6,
      },
      wearableSyncs7d,
      auditLogsTotal: recentAuditCount,
      generatedAt: now.toISOString(),
    };
  }

  async listUsers(query: AdminUsersQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 25;
    const skip = (page - 1) * limit;
    const search = query.q?.trim();

    const where: Prisma.UserWhereInput = {
      ...(query.includeDeleted ? {} : { deletedAt: null }),
      ...(query.role ? { role: query.role } : {}),
      ...(query.planTier ? { planTier: query.planTier } : {}),
      ...(search
        ? {
            OR: [
              { email: { contains: search, mode: 'insensitive' } },
              { name: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          planTier: true,
          deletedAt: true,
          createdAt: true,
          updatedAt: true,
          profile: {
            select: { onboardingCompletedAt: true },
          },
          _count: {
            select: { meals: true, workoutSessions: true, aiUsageLogs: true },
          },
        },
      }),
      this.prisma.user.count({ where }),
    ]);

    return {
      items: items.map((u) => ({
        id: u.id,
        email: u.email,
        name: u.name,
        role: u.role,
        planTier: u.planTier,
        isDeleted: u.deletedAt !== null,
        deletedAt: u.deletedAt ? u.deletedAt.toISOString() : null,
        onboardingCompleted: Boolean(u.profile?.onboardingCompletedAt),
        counts: u._count,
        createdAt: u.createdAt.toISOString(),
      })),
      meta: { page, limit, total },
    };
  }

  async updateUser(
    actor: AdminActor,
    targetUserId: string,
    dto: AdminUpdateUserDto,
  ) {
    if (
      dto.planTier === undefined &&
      dto.role === undefined &&
      dto.isDeleted === undefined
    ) {
      throw new BadRequestException(
        'Provide at least one field to update (planTier, role, or isDeleted)',
      );
    }

    if (
      targetUserId === actor.id &&
      (dto.role !== undefined || dto.isDeleted !== undefined)
    ) {
      throw new BadRequestException({
        code: 'SELF_MODIFICATION_FORBIDDEN',
        message:
          'Admins cannot modify their own role or soft-delete their own active account',
      });
    }

    const existing = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, email: true, role: true, planTier: true, deletedAt: true },
    });
    if (!existing) {
      throw new NotFoundException('Target user not found');
    }

    const now = new Date();
    const updated = await this.prisma.$transaction(async (tx) => {
      const nextDeletedAt =
        dto.isDeleted === undefined
          ? existing.deletedAt
          : dto.isDeleted
            ? existing.deletedAt ?? now
            : null;

      const userRow = await tx.user.update({
        where: { id: targetUserId },
        data: {
          ...(dto.planTier !== undefined ? { planTier: dto.planTier } : {}),
          ...(dto.role !== undefined ? { role: dto.role } : {}),
          ...(dto.isDeleted !== undefined ? { deletedAt: nextDeletedAt } : {}),
        },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          planTier: true,
          deletedAt: true,
          createdAt: true,
          profile: {
            select: {
              onboardingCompletedAt: true,
            },
          },
        },
      });

      if (dto.isDeleted === true) {
        await tx.refreshToken.updateMany({
          where: { userId: targetUserId, revokedAt: null },
          data: { revokedAt: now },
        });
        await tx.pushSubscription.updateMany({
          where: { userId: targetUserId, isActive: true },
          data: { isActive: false, revokedAt: now },
        });
      }

      const actions: string[] = [];
      if (dto.planTier !== undefined && dto.planTier !== existing.planTier) {
        actions.push(`plan:${existing.planTier}->${dto.planTier}`);
      }
      if (dto.role !== undefined && dto.role !== existing.role) {
        actions.push(`role:${existing.role}->${dto.role}`);
      }
      if (dto.isDeleted !== undefined) {
        actions.push(dto.isDeleted ? 'softDeleted' : 'restored');
      }

      const primaryAction =
        dto.isDeleted === true
          ? 'USER_SOFT_DELETED'
          : dto.isDeleted === false
            ? 'USER_RESTORED'
            : dto.role !== undefined && dto.role !== existing.role
              ? 'USER_ROLE_UPDATED'
              : 'USER_PLAN_UPDATED';

      await this.recordAudit(
        actor,
        {
          action: primaryAction,
          targetType: 'USER',
          targetId: targetUserId,
          summary: `Updated user ${maskEmail(existing.email)} (${actions.join(', ') || 'no-op'})`,
          metadata: {
            previousRole: existing.role,
            nextRole: userRow.role,
            previousPlanTier: existing.planTier,
            nextPlanTier: userRow.planTier,
            isDeleted: userRow.deletedAt !== null,
          },
        },
        tx,
      );

      return userRow;
    });

    return {
      id: updated.id,
      email: updated.email,
      name: updated.name,
      role: updated.role,
      planTier: updated.planTier,
      isDeleted: updated.deletedAt !== null,
      deletedAt: updated.deletedAt ? updated.deletedAt.toISOString() : null,
      onboardingCompleted: Boolean(updated.profile?.onboardingCompletedAt),
      createdAt: updated.createdAt.toISOString(),
    };
  }

  async listFoods(query: AdminFoodsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 25;
    const skip = (page - 1) * limit;
    const search = query.q?.trim();

    const where: Prisma.FoodCatalogItemWhereInput = {
      ...(query.scope === 'GLOBAL'
        ? { createdByUserId: null }
        : query.scope === 'CUSTOM'
          ? { createdByUserId: { not: null } }
          : {}),
      ...(query.verifiedOnly ? { isVerified: true } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { category: { contains: search, mode: 'insensitive' } },
              { barcode: { contains: search } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.foodCatalogItem.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ isVerified: 'asc' }, { updatedAt: 'desc' }],
      }),
      this.prisma.foodCatalogItem.count({ where }),
    ]);

    return {
      items: items.map((f) => ({
        id: f.id,
        name: f.name,
        cuisine: f.cuisine,
        category: f.category,
        barcode: f.barcode,
        brandName: f.brandName,
        caloriesPer100g: f.caloriesPer100g,
        proteinPer100g: f.proteinPer100g,
        carbsPer100g: f.carbsPer100g,
        fatPer100g: f.fatPer100g,
        allergens: f.allergens,
        dietaryTags: f.dietaryTags,
        isVerified: f.isVerified,
        isCustom: f.createdByUserId !== null,
        createdAt: f.createdAt.toISOString(),
      })),
      meta: { page, limit, total },
    };
  }

  async createGlobalFood(actor: AdminActor, dto: AdminCreateFoodDto) {
    if (dto.barcode) {
      const collision = await this.prisma.foodCatalogItem.findUnique({
        where: { barcode: dto.barcode },
        select: { id: true },
      });
      if (collision) {
        throw new ConflictException({
          code: 'BARCODE_ALREADY_EXISTS',
          message: 'A catalog food with this barcode already exists',
        });
      }
    }

    const created = await this.prisma.$transaction(async (tx) => {
      const item = await tx.foodCatalogItem.create({
        data: {
          seedKey: null,
          createdByUserId: null,
          name: dto.name,
          aliases: [],
          cuisine: dto.cuisine ?? FoodCuisine.PAN_INDIAN,
          category: dto.category ?? 'CUSTOM',
          barcode: dto.barcode ?? null,
          barcodeSource: dto.barcode ? 'ADMIN_CURATED' : null,
          brandName: dto.brandName ?? null,
          caloriesPer100g: dto.caloriesPer100g,
          proteinPer100g: dto.proteinPer100g,
          carbsPer100g: dto.carbsPer100g,
          fatPer100g: dto.fatPer100g,
          allergens: (dto.allergens ?? []).map((a) => a.toUpperCase()),
          dietaryTags: dto.dietaryTags ?? [],
          commonServings: [{ label: '100g', unit: 'g', grams: 100, isDefault: true }],
          isVerified: true,
        },
      });

      await this.recordAudit(
        actor,
        {
          action: 'FOOD_CREATED',
          targetType: 'FOOD_CATALOG',
          targetId: item.id,
          summary: `Created verified global food "${item.name}"`,
          metadata: { barcode: item.barcode },
        },
        tx,
      );

      return item;
    });

    return created;
  }

  async updateFood(
    actor: AdminActor,
    foodId: string,
    dto: AdminUpdateFoodDto,
  ) {
    const existing = await this.prisma.foodCatalogItem.findUnique({
      where: { id: foodId },
    });
    if (!existing) {
      throw new NotFoundException('Food catalog item not found');
    }

    if (dto.barcode && dto.barcode !== existing.barcode) {
      const collision = await this.prisma.foodCatalogItem.findUnique({
        where: { barcode: dto.barcode },
        select: { id: true },
      });
      if (collision) {
        throw new ConflictException({
          code: 'BARCODE_ALREADY_EXISTS',
          message: 'Barcode already belongs to another catalog food',
        });
      }
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const item = await tx.foodCatalogItem.update({
        where: { id: foodId },
        data: {
          ...(dto.name !== undefined ? { name: dto.name } : {}),
          ...(dto.caloriesPer100g !== undefined
            ? { caloriesPer100g: dto.caloriesPer100g }
            : {}),
          ...(dto.proteinPer100g !== undefined
            ? { proteinPer100g: dto.proteinPer100g }
            : {}),
          ...(dto.carbsPer100g !== undefined
            ? { carbsPer100g: dto.carbsPer100g }
            : {}),
          ...(dto.fatPer100g !== undefined ? { fatPer100g: dto.fatPer100g } : {}),
          ...(dto.barcode !== undefined ? { barcode: dto.barcode } : {}),
          ...(dto.promoteToGlobal ? { createdByUserId: null, isVerified: true } : {}),
          ...(dto.isVerified !== undefined && !dto.promoteToGlobal
            ? { isVerified: dto.isVerified }
            : {}),
        },
      });

      await this.recordAudit(
        actor,
        {
          action:
            dto.promoteToGlobal || dto.isVerified === true
              ? 'FOOD_VERIFIED'
              : 'FOOD_UPDATED',
          targetType: 'FOOD_CATALOG',
          targetId: foodId,
          summary: `${dto.promoteToGlobal ? 'Promoted & verified' : 'Updated'} food "${item.name}"`,
          metadata: {
            isVerified: item.isVerified,
            isGlobal: item.createdByUserId === null,
          },
        },
        tx,
      );

      return item;
    });

    return updated;
  }

  async deleteFood(actor: AdminActor, foodId: string) {
    const existing = await this.prisma.foodCatalogItem.findUnique({
      where: { id: foodId },
      select: { id: true, name: true },
    });
    if (!existing) {
      throw new NotFoundException('Food catalog item not found');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.foodCatalogItem.delete({ where: { id: foodId } });
      await this.recordAudit(
        actor,
        {
          action: 'FOOD_DELETED',
          targetType: 'FOOD_CATALOG',
          targetId: foodId,
          summary: `Deleted catalog food "${existing.name}"`,
        },
        tx,
      );
    });

    return { deleted: true, id: foodId };
  }

  async listExercises(query: AdminExercisesQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 25;
    const skip = (page - 1) * limit;
    const search = query.q?.trim();

    const where: Prisma.ExerciseCatalogItemWhereInput = {
      ...(query.scope === 'GLOBAL'
        ? { createdByUserId: null }
        : query.scope === 'CUSTOM'
          ? { createdByUserId: { not: null } }
          : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { primaryMuscle: { contains: search, mode: 'insensitive' } },
              { equipment: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.exerciseCatalogItem.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ isVerified: 'asc' }, { updatedAt: 'desc' }],
      }),
      this.prisma.exerciseCatalogItem.count({ where }),
    ]);

    return {
      items: items.map((e) => ({
        id: e.id,
        name: e.name,
        primaryMuscle: e.primaryMuscle,
        secondaryMuscles: e.secondaryMuscles,
        equipment: e.equipment,
        movementPattern: e.movementPattern,
        difficulty: e.difficulty,
        environment: e.environment,
        isCompound: e.isCompound,
        isVerified: e.isVerified,
        isCustom: e.createdByUserId !== null,
        createdAt: e.createdAt.toISOString(),
      })),
      meta: { page, limit, total },
    };
  }

  async createGlobalExercise(actor: AdminActor, dto: AdminCreateExerciseDto) {
    const created = await this.prisma.$transaction(async (tx) => {
      const item = await tx.exerciseCatalogItem.create({
        data: {
          seedKey: null,
          createdByUserId: null,
          name: dto.name,
          aliases: [],
          primaryMuscle: dto.primaryMuscle,
          secondaryMuscles: dto.secondaryMuscles ?? [],
          equipment: dto.equipment.toUpperCase(),
          movementPattern: dto.movementPattern,
          environment: dto.environment ?? [TrainingEnvironment.GYM],
          difficulty: dto.difficulty ?? 'INTERMEDIATE',
          instructions: ['Perform controlled full-range repetitions with steady tempo.'],
          isCompound: dto.isCompound ?? true,
          isVerified: true,
        },
      });

      await this.recordAudit(
        actor,
        {
          action: 'EXERCISE_CREATED',
          targetType: 'EXERCISE_CATALOG',
          targetId: item.id,
          summary: `Created verified global exercise "${item.name}"`,
        },
        tx,
      );

      return item;
    });

    return created;
  }

  async updateExercise(
    actor: AdminActor,
    exerciseId: string,
    dto: AdminUpdateExerciseDto,
  ) {
    const existing = await this.prisma.exerciseCatalogItem.findUnique({
      where: { id: exerciseId },
    });
    if (!existing) {
      throw new NotFoundException('Exercise catalog item not found');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const item = await tx.exerciseCatalogItem.update({
        where: { id: exerciseId },
        data: {
          ...(dto.name !== undefined ? { name: dto.name } : {}),
          ...(dto.primaryMuscle !== undefined
            ? { primaryMuscle: dto.primaryMuscle }
            : {}),
          ...(dto.equipment !== undefined
            ? { equipment: dto.equipment.toUpperCase() }
            : {}),
          ...(dto.promoteToGlobal ? { createdByUserId: null, isVerified: true } : {}),
          ...(dto.isVerified !== undefined && !dto.promoteToGlobal
            ? { isVerified: dto.isVerified }
            : {}),
        },
      });

      await this.recordAudit(
        actor,
        {
          action:
            dto.promoteToGlobal || dto.isVerified === true
              ? 'EXERCISE_VERIFIED'
              : 'EXERCISE_UPDATED',
          targetType: 'EXERCISE_CATALOG',
          targetId: exerciseId,
          summary: `${dto.promoteToGlobal ? 'Promoted & verified' : 'Updated'} exercise "${item.name}"`,
          metadata: {
            isVerified: item.isVerified,
            isGlobal: item.createdByUserId === null,
          },
        },
        tx,
      );

      return item;
    });

    return updated;
  }

  async deleteExercise(actor: AdminActor, exerciseId: string) {
    const existing = await this.prisma.exerciseCatalogItem.findUnique({
      where: { id: exerciseId },
      select: { id: true, name: true },
    });
    if (!existing) {
      throw new NotFoundException('Exercise catalog item not found');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.exerciseCatalogItem.delete({ where: { id: exerciseId } });
      await this.recordAudit(
        actor,
        {
          action: 'EXERCISE_DELETED',
          targetType: 'EXERCISE_CATALOG',
          targetId: exerciseId,
          summary: `Deleted catalog exercise "${existing.name}"`,
        },
        tx,
      );
    });

    return { deleted: true, id: exerciseId };
  }

  async getAiUsageTelemetry(query: AdminAiUsageQueryDto) {
    const days = query.days ?? 30;
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const [byFeatureRaw, topUsersRaw, totalsAgg] = await Promise.all([
      this.prisma.aiUsageLog.groupBy({
        by: ['featureType'],
        where: { createdAt: { gte: since } },
        _count: { id: true },
        _sum: {
          promptTokens: true,
          responseTokens: true,
          estimatedCostUsd: true,
          durationMs: true,
        },
        orderBy: { _count: { id: 'desc' } },
      }),
      this.prisma.aiUsageLog.groupBy({
        by: ['userId'],
        where: { createdAt: { gte: since } },
        _count: { id: true },
        _sum: { estimatedCostUsd: true, promptTokens: true, responseTokens: true },
        orderBy: { _count: { id: 'desc' } },
        take: 10,
      }),
      this.prisma.aiUsageLog.aggregate({
        where: { createdAt: { gte: since } },
        _count: { id: true },
        _sum: {
          promptTokens: true,
          responseTokens: true,
          estimatedCostUsd: true,
        },
      }),
    ]);

    const userIds = topUsersRaw.map((u) => u.userId);
    const userRecords =
      userIds.length > 0
        ? await this.prisma.user.findMany({
            where: { id: { in: userIds } },
            select: { id: true, email: true, planTier: true },
          })
        : [];
    const userMap = new Map(userRecords.map((u) => [u.id, u]));

    return {
      windowDays: days,
      totals: {
        requests: totalsAgg._count.id,
        promptTokens: totalsAgg._sum.promptTokens ?? 0,
        responseTokens: totalsAgg._sum.responseTokens ?? 0,
        estimatedCostUsd:
          Math.round((totalsAgg._sum.estimatedCostUsd ?? 0) * 1e6) / 1e6,
      },
      byFeature: byFeatureRaw.map((f) => ({
        featureType: f.featureType,
        requests: f._count.id,
        promptTokens: f._sum.promptTokens ?? 0,
        responseTokens: f._sum.responseTokens ?? 0,
        estimatedCostUsd:
          Math.round((f._sum.estimatedCostUsd ?? 0) * 1e6) / 1e6,
        avgDurationMs:
          f._count.id > 0
            ? Math.round((f._sum.durationMs ?? 0) / f._count.id)
            : 0,
      })),
      topConsumers: topUsersRaw.map((u) => {
        const meta = userMap.get(u.userId);
        return {
          userId: u.userId,
          maskedEmail: meta ? maskEmail(meta.email) : '***',
          planTier: meta?.planTier ?? 'FREE',
          requests: u._count.id,
          totalTokens:
            (u._sum.promptTokens ?? 0) + (u._sum.responseTokens ?? 0),
          estimatedCostUsd:
            Math.round((u._sum.estimatedCostUsd ?? 0) * 1e6) / 1e6,
        };
      }),
    };
  }

  async listAuditLogs(query: AdminAuditLogsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 25;
    const skip = (page - 1) * limit;

    const where: Prisma.AdminAuditLogWhereInput = {
      ...(query.action ? { action: query.action } : {}),
      ...(query.targetType ? { targetType: query.targetType } : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.adminAuditLog.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.adminAuditLog.count({ where }),
    ]);

    return {
      items: items.map((l) => ({
        id: l.id,
        actorUserId: l.actorUserId,
        actorEmail: maskEmail(l.actorEmail),
        action: l.action,
        targetType: l.targetType,
        targetId: l.targetId,
        summary: l.summary,
        metadata: l.metadata,
        createdAt: l.createdAt.toISOString(),
      })),
      meta: { page, limit, total },
    };
  }
}
