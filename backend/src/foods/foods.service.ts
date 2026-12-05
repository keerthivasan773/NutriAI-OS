import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateCustomFoodDto,
  CreateCustomRecipeDto,
  SearchFoodsQueryDto,
  SubstitutesQueryDto,
  ToggleFavoriteDto,
} from './dto/foods.dto';
import { CommonServing, FoodCuisine } from './domain/food.types';
import {
  MacroSubstitutionEngine,
  SubstitutionFoodCandidate,
} from './domain/macro-substitution';

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

@Injectable()
export class FoodsService {
  constructor(private readonly prisma: PrismaService) {}

  async searchFoods(userId: string, query: SearchFoodsQueryDto) {
    const limit = query.limit ?? 25;
    const offset = query.offset ?? 0;
    const searchText = query.q?.trim().toLowerCase() ?? '';

    const visibilityFilter: Prisma.FoodCatalogItemWhereInput = query.customOnly
      ? { createdByUserId: userId }
      : { OR: [{ createdByUserId: null }, { createdByUserId: userId }] };

    const where: Prisma.FoodCatalogItemWhereInput = {
      AND: [
        visibilityFilter,
        ...(query.cuisine ? [{ cuisine: query.cuisine }] : []),
        ...(query.dietaryTag ? [{ dietaryTags: { has: query.dietaryTag } }] : []),
        ...(query.favoritesOnly
          ? [{ preferences: { some: { userId, isFavorite: true } } }]
          : []),
        ...(query.recentOnly
          ? [{ preferences: { some: { userId, lastUsedAt: { not: null } } } }]
          : []),
      ],
    };

    const [rows, profile] = await Promise.all([
      this.prisma.foodCatalogItem.findMany({
        where,
        include: {
          preferences: {
            where: { userId },
            take: 1,
          },
        },
        orderBy: [{ isVerified: 'desc' }, { name: 'asc' }],
      }),
      this.prisma.userProfile.findUnique({
        where: { userId },
        select: {
          allergies: true,
          dietaryPreferences: true,
          regionalCuisine: true,
        },
      }),
    ]);

    const excludedAllergens = query.respectProfile ? (profile?.allergies ?? []) : [];
    const dietaryPreferences = query.respectProfile
      ? (profile?.dietaryPreferences ?? [])
      : [];
    const regionalCuisine = profile?.regionalCuisine ?? null;

    let filtered = rows.filter((item) => {
      if (searchText) {
        const nameMatch = item.name.toLowerCase().includes(searchText);
        const aliasMatch = item.aliases.some((alias) =>
          alias.toLowerCase().includes(searchText),
        );
        const categoryLabel = item.category.replace(/_/g, ' ').toLowerCase();
        const singularQuery =
          searchText.endsWith('s') && searchText.length > 3
            ? searchText.slice(0, -1)
            : searchText;
        const categoryMatch =
          singularQuery.length >= 3 && categoryLabel.includes(singularQuery);
        if (!nameMatch && !aliasMatch && !categoryMatch) {
          return false;
        }
      }

      if (query.respectProfile) {
        const candidate = this.toSubstitutionCandidate(item);
        if (
          MacroSubstitutionEngine.conflictsWithAllergies(
            candidate,
            excludedAllergens,
          ) ||
          MacroSubstitutionEngine.conflictsWithDietaryPreferences(
            candidate,
            dietaryPreferences,
          )
        ) {
          return false;
        }
      }

      return true;
    });

    filtered = this.sortSearchResults(
      filtered,
      searchText,
      Boolean(query.recentOnly),
      regionalCuisine,
    );

    const total = filtered.length;
    const paged = filtered.slice(offset, offset + limit);

    return {
      items: paged.map((item) => this.mapCatalogItem(item)),
      meta: { total, limit, offset },
      appliedFilters: {
        excludedAllergens,
        dietaryPreferences,
        regionalCuisine,
      },
    };
  }

  async lookupByBarcode(userId: string, rawCode: string) {
    const normalizedCode = (rawCode ?? '').trim();
    if (!/^\d{8,14}$/.test(normalizedCode)) {
      throw new BadRequestException({
        code: 'INVALID_BARCODE_FORMAT',
        message: 'Barcode must be 8 to 14 numeric digits',
      });
    }

    const candidates = [normalizedCode];
    if (normalizedCode.length === 12) {
      candidates.push(`0${normalizedCode}`);
    } else if (normalizedCode.length === 13 && normalizedCode.startsWith('0')) {
      candidates.push(normalizedCode.slice(1));
    }

    const [item, profile] = await Promise.all([
      this.prisma.foodCatalogItem.findFirst({
        where: {
          barcode: { in: candidates },
          OR: [{ createdByUserId: null }, { createdByUserId: userId }],
        },
        include: {
          preferences: {
            where: { userId },
            take: 1,
          },
        },
      }),
      this.prisma.userProfile.findUnique({
        where: { userId },
        select: { allergies: true, dietaryPreferences: true },
      }),
    ]);

    if (!item) {
      throw new NotFoundException({
        code: 'BARCODE_NOT_FOUND',
        message: 'No catalog item matches this barcode',
        barcode: normalizedCode,
        canCreateCustomFood: true,
      });
    }

    const mapped = this.mapCatalogItem(item);
    const candidate = this.toSubstitutionCandidate(item);
    const userAllergies = profile?.allergies ?? [];
    const userDietaryPrefs = profile?.dietaryPreferences ?? [];
    const allergenConflict = MacroSubstitutionEngine.conflictsWithAllergies(
      candidate,
      userAllergies,
    );
    const dietaryConflict =
      MacroSubstitutionEngine.conflictsWithDietaryPreferences(
        candidate,
        userDietaryPrefs,
      );

    const profileWarnings: string[] = [];
    if (allergenConflict) {
      const matched = item.allergens.filter((a) =>
        userAllergies.some((ua) => ua.toUpperCase() === a.toUpperCase()),
      );
      profileWarnings.push(
        `Allergen alert (${matched.length > 0 ? matched.join(', ') : item.allergens.join(', ')}) matches your profile.`,
      );
    }
    if (dietaryConflict) {
      profileWarnings.push(
        'Dietary preference note: this packaged item may not match your profile preferences.',
      );
    }

    return {
      matched: true,
      barcode: normalizedCode,
      item: mapped,
      profileWarnings,
      hasProfileConflict: allergenConflict || dietaryConflict,
    };
  }

  async createCustomFood(userId: string, dto: CreateCustomFoodDto) {
    const normalizedBarcode = dto.barcode?.trim() || null;
    if (normalizedBarcode) {
      const existingBarcode = await this.prisma.foodCatalogItem.findUnique({
        where: { barcode: normalizedBarcode },
        select: { id: true, createdByUserId: true },
      });
      if (existingBarcode) {
        throw new ConflictException({
          code: 'BARCODE_ALREADY_EXISTS',
          message: 'A food item with this barcode is already registered',
        });
      }
    }

    const commonServings: CommonServing[] =
      dto.commonServings && dto.commonServings.length > 0
        ? dto.commonServings
        : [{ label: '100g', unit: 'g', grams: 100, isDefault: true }];

    const created = await this.prisma.foodCatalogItem.create({
      data: {
        seedKey: null,
        createdByUserId: userId,
        name: dto.name,
        aliases: dto.aliases ?? [],
        cuisine: dto.cuisine ?? FoodCuisine.GLOBAL,
        category: dto.category ?? 'CUSTOM',
        barcode: normalizedBarcode,
        barcodeSource: normalizedBarcode ? 'USER_CUSTOM' : null,
        brandName: dto.brandName?.trim() || null,
        caloriesPer100g: dto.caloriesPer100g,
        proteinPer100g: dto.proteinPer100g,
        carbsPer100g: dto.carbsPer100g,
        fatPer100g: dto.fatPer100g,
        fiberPer100g: dto.fiberPer100g ?? null,
        sugarPer100g: dto.sugarPer100g ?? null,
        sodiumMgPer100g: dto.sodiumMgPer100g ?? null,
        allergens: (dto.allergens ?? []).map((a) => a.toUpperCase()),
        dietaryTags: dto.dietaryTags ?? [],
        commonServings: commonServings as unknown as Prisma.InputJsonValue,
        isVerified: false,
      },
    });

    return this.mapCatalogItem({ ...created, preferences: [] });
  }

  async deleteCustomFood(userId: string, id: string) {
    const existing = await this.prisma.foodCatalogItem.findUnique({
      where: { id },
      select: { id: true, createdByUserId: true },
    });

    if (!existing) {
      throw new NotFoundException('Custom food not found');
    }

    if (existing.createdByUserId === null) {
      throw new ForbiddenException('Global catalog foods cannot be deleted');
    }

    if (existing.createdByUserId !== userId) {
      throw new NotFoundException('Custom food not found');
    }

    await this.prisma.foodCatalogItem.deleteMany({
      where: { id, createdByUserId: userId },
    });

    return { deleted: true, id };
  }

  async toggleFavorite(
    userId: string,
    foodItemId: string,
    dto: ToggleFavoriteDto,
  ) {
    const visibleItem = await this.prisma.foodCatalogItem.findFirst({
      where: {
        id: foodItemId,
        OR: [{ createdByUserId: null }, { createdByUserId: userId }],
      },
      select: { id: true },
    });

    if (!visibleItem) {
      throw new NotFoundException('Food item not found');
    }

    const existingPref = await this.prisma.userFoodPreference.findUnique({
      where: { userId_foodItemId: { userId, foodItemId } },
      select: { isFavorite: true },
    });

    const nextFavorite =
      dto?.isFavorite !== undefined
        ? dto.isFavorite
        : !(existingPref?.isFavorite ?? false);

    const pref = await this.prisma.userFoodPreference.upsert({
      where: { userId_foodItemId: { userId, foodItemId } },
      create: {
        userId,
        foodItemId,
        isFavorite: nextFavorite,
        useCount: 0,
      },
      update: {
        isFavorite: nextFavorite,
      },
    });

    return { foodItemId, isFavorite: pref.isFavorite };
  }

  async getRecipes(userId: string) {
    const recipes = await this.prisma.customRecipe.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
    });

    return { recipes };
  }

  async createRecipe(userId: string, dto: CreateCustomRecipeDto) {
    const referencedFoodIds = Array.from(
      new Set(
        dto.ingredients
          .map((ing) => ing.foodItemId)
          .filter((id): id is string => Boolean(id)),
      ),
    );

    if (referencedFoodIds.length > 0) {
      const visibleCount = await this.prisma.foodCatalogItem.count({
        where: {
          id: { in: referencedFoodIds },
          OR: [{ createdByUserId: null }, { createdByUserId: userId }],
        },
      });
      if (visibleCount !== referencedFoodIds.length) {
        throw new NotFoundException(
          'One or more referenced food catalog items were not found',
        );
      }
    }

    let totalCalories = 0;
    let totalProtein = 0;
    let totalCarbs = 0;
    let totalFat = 0;
    let totalFiber = 0;
    let allIngredientsHaveFiber = true;

    for (const ing of dto.ingredients) {
      totalCalories += ing.calories;
      totalProtein += ing.protein;
      totalCarbs += ing.carbs;
      totalFat += ing.fat;
      if (ing.fiber === undefined || ing.fiber === null) {
        allIngredientsHaveFiber = false;
      } else {
        totalFiber += ing.fiber;
      }
    }

    const recipe = await this.prisma.customRecipe.create({
      data: {
        userId,
        name: dto.name,
        servings: dto.servings,
        instructions: dto.instructions ?? null,
        ingredients: dto.ingredients as unknown as Prisma.InputJsonValue,
        caloriesPerServing: round1(totalCalories / dto.servings),
        proteinPerServing: round1(totalProtein / dto.servings),
        carbsPerServing: round1(totalCarbs / dto.servings),
        fatPerServing: round1(totalFat / dto.servings),
        fiberPerServing: allIngredientsHaveFiber
          ? round1(totalFiber / dto.servings)
          : null,
      },
    });

    return recipe;
  }

  async deleteRecipe(userId: string, id: string) {
    const result = await this.prisma.customRecipe.deleteMany({
      where: { id, userId },
    });

    if (result.count === 0) {
      throw new NotFoundException('Recipe not found');
    }

    return { deleted: true, id };
  }

  async getSubstitutes(
    userId: string,
    foodItemId: string,
    query: SubstitutesQueryDto,
  ) {
    const sourceRow = await this.prisma.foodCatalogItem.findFirst({
      where: {
        id: foodItemId,
        OR: [{ createdByUserId: null }, { createdByUserId: userId }],
      },
    });

    if (!sourceRow) {
      throw new NotFoundException('Food item not found');
    }

    const [profile, candidateRows] = await Promise.all([
      this.prisma.userProfile.findUnique({
        where: { userId },
        select: {
          allergies: true,
          dietaryPreferences: true,
          regionalCuisine: true,
          onboardingCompletedAt: true,
        },
      }),
      this.prisma.foodCatalogItem.findMany({
        where: {
          OR: [{ createdByUserId: null }, { createdByUserId: userId }],
        },
      }),
    ]);

    const result = MacroSubstitutionEngine.findSubstitutes({
      sourceFood: this.toSubstitutionCandidate(sourceRow),
      sourceGrams: query.grams ?? 100,
      candidates: candidateRows.map((c) => this.toSubstitutionCandidate(c)),
      userProfile: profile,
      goal: query.goal ?? 'balanced',
      limit: query.limit ?? 5,
    });

    const candidateById = new Map(candidateRows.map((c) => [c.id, c]));
    const mappedSource = this.mapCatalogItem({ ...sourceRow, preferences: [] });

    return {
      source: mappedSource,
      sourceFoodId: sourceRow.id,
      sourceFood: mappedSource,
      targetGrams: query.grams ?? 100,
      ...result,
      substitutes: result.substitutes.map((s) => {
        const candidateRow = candidateById.get(s.foodItemId);
        return {
          ...s,
          recommendedGrams: s.suggestedGrams,
          calorieDiff: s.deltaCalories,
          proteinDiff: s.deltaProtein,
          foodItem: candidateRow
            ? this.mapCatalogItem({ ...candidateRow, preferences: [] })
            : undefined,
        };
      }),
    };
  }

  private sortSearchResults<
    T extends {
      name: string;
      cuisine: string;
      preferences: Array<{
        isFavorite: boolean;
        useCount: number;
        lastUsedAt: Date | null;
      }>;
    },
  >(
    items: T[],
    searchText: string,
    recentOnly: boolean,
    regionalCuisine: string | null,
  ): T[] {
    return [...items].sort((a, b) => {
      if (recentOnly) {
        const aTime = a.preferences[0]?.lastUsedAt?.getTime() ?? 0;
        const bTime = b.preferences[0]?.lastUsedAt?.getTime() ?? 0;
        if (bTime !== aTime) {
          return bTime - aTime;
        }
      }

      if (searchText) {
        const aName = a.name.toLowerCase();
        const bName = b.name.toLowerCase();
        const aRank = aName === searchText ? 0 : aName.startsWith(searchText) ? 1 : 2;
        const bRank = bName === searchText ? 0 : bName.startsWith(searchText) ? 1 : 2;
        if (aRank !== bRank) {
          return aRank - bRank;
        }
      }

      const aFav = a.preferences[0]?.isFavorite ? 1 : 0;
      const bFav = b.preferences[0]?.isFavorite ? 1 : 0;
      if (bFav !== aFav) {
        return bFav - aFav;
      }

      if (regionalCuisine) {
        const aReg = a.cuisine === regionalCuisine ? 1 : 0;
        const bReg = b.cuisine === regionalCuisine ? 1 : 0;
        if (bReg !== aReg) {
          return bReg - aReg;
        }
      }

      return a.name.localeCompare(b.name);
    });
  }

  private toSubstitutionCandidate(item: {
    id: string;
    name: string;
    aliases: string[];
    cuisine: string;
    category: string;
    caloriesPer100g: number;
    proteinPer100g: number;
    carbsPer100g: number;
    fatPer100g: number;
    fiberPer100g: number | null;
    allergens: string[];
    dietaryTags: string[];
    commonServings: unknown;
    isVerified: boolean;
  }): SubstitutionFoodCandidate {
    return {
      id: item.id,
      name: item.name,
      aliases: item.aliases,
      cuisine: item.cuisine,
      category: item.category,
      caloriesPer100g: item.caloriesPer100g,
      proteinPer100g: item.proteinPer100g,
      carbsPer100g: item.carbsPer100g,
      fatPer100g: item.fatPer100g,
      fiberPer100g: item.fiberPer100g ?? null,
      allergens: item.allergens,
      dietaryTags: item.dietaryTags,
      commonServings: Array.isArray(item.commonServings)
        ? (item.commonServings as CommonServing[])
        : [],
      isVerified: item.isVerified,
    };
  }

  private mapCatalogItem(item: {
    id: string;
    seedKey: string | null;
    createdByUserId: string | null;
    name: string;
    aliases: string[];
    cuisine: string;
    category: string;
    barcode?: string | null;
    barcodeSource?: string | null;
    brandName?: string | null;
    caloriesPer100g: number;
    proteinPer100g: number;
    carbsPer100g: number;
    fatPer100g: number;
    fiberPer100g: number | null;
    sugarPer100g: number | null;
    sodiumMgPer100g: number | null;
    allergens: string[];
    dietaryTags: string[];
    commonServings: unknown;
    isVerified: boolean;
    preferences?: Array<{
      isFavorite: boolean;
      useCount: number;
      lastUsedAt: Date | null;
    }>;
  }) {
    const pref = item.preferences?.[0];
    return {
      id: item.id,
      seedKey: item.seedKey,
      createdByUserId: item.createdByUserId,
      isCustom: item.createdByUserId !== null,
      name: item.name,
      aliases: item.aliases,
      cuisine: item.cuisine,
      category: item.category,
      barcode: item.barcode ?? null,
      barcodeSource: item.barcodeSource ?? null,
      brandName: item.brandName ?? null,
      caloriesPer100g: item.caloriesPer100g,
      proteinPer100g: item.proteinPer100g,
      carbsPer100g: item.carbsPer100g,
      fatPer100g: item.fatPer100g,
      fiberPer100g: item.fiberPer100g ?? null,
      sugarPer100g: item.sugarPer100g ?? null,
      sodiumMgPer100g: item.sodiumMgPer100g ?? null,
      allergens: item.allergens,
      dietaryTags: item.dietaryTags,
      commonServings: Array.isArray(item.commonServings)
        ? (item.commonServings as CommonServing[])
        : [],
      isVerified: item.isVerified,
      isFavorite: pref?.isFavorite ?? false,
      useCount: pref?.useCount ?? 0,
      lastUsedAt: pref?.lastUsedAt ? pref.lastUsedAt.toISOString() : null,
    };
  }
}
