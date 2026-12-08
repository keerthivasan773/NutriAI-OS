import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { FoodsService } from './foods.service';
import { FoodsSeedService } from './foods-seed.service';
import { PrismaService } from '../prisma/prisma.service';
import { DietaryTag, FoodCuisine } from './domain/food.types';
import { FOOD_CATALOG_SEED } from './data/food-catalog.seed';
import { SOUTH_INDIAN_EXTRA_FOODS_SEED } from './data/south-indian-foods.seed';
import { FRUITS_AND_SI_SNACKS_SEED } from './data/fruits-and-si-snacks.seed';
import { TAMIL_NADU_EXTRA_FOODS_SEED } from './data/tamil-nadu-foods.seed';

describe('FoodsService & FoodsSeedService', () => {
  let service: FoodsService;
  let seedService: FoodsSeedService;
  let prismaMock: any;

  const userId = '11111111-1111-4111-8111-111111111111';
  const globalFoodId = '22222222-2222-4222-8222-222222222222';
  const customFoodId = '33333333-3333-4333-8333-333333333333';
  const otherUserId = '44444444-4444-4444-8444-444444444444';

  const makeCatalogRow = (overrides: Record<string, unknown> = {}) => ({
    id: globalFoodId,
    seedKey: 'dal-tadka',
    createdByUserId: null,
    name: 'Dal Tadka (Yellow Toor Dal)',
    aliases: ['Yellow Dal', 'Toor Dal Fry'],
    cuisine: FoodCuisine.NORTH_INDIAN,
    category: 'LENTIL_PULSE',
    caloriesPer100g: 112,
    proteinPer100g: 5.8,
    carbsPer100g: 15.2,
    fatPer100g: 3.1,
    fiberPer100g: 3.4,
    sugarPer100g: 0.9,
    sodiumMgPer100g: 295,
    allergens: [],
    dietaryTags: [DietaryTag.VEGETARIAN, DietaryTag.VEGAN],
    commonServings: [{ label: '1 katori', unit: 'katori', grams: 150, isDefault: true }],
    isVerified: true,
    preferences: [],
    ...overrides,
  });

  beforeEach(async () => {
    prismaMock = {
      foodCatalogItem: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        deleteMany: jest.fn(),
        count: jest.fn(),
        upsert: jest.fn(),
      },
      userFoodPreference: {
        findUnique: jest.fn(),
        upsert: jest.fn(),
      },
      customRecipe: {
        findMany: jest.fn(),
        create: jest.fn(),
        deleteMany: jest.fn(),
      },
      userProfile: {
        findUnique: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FoodsService,
        FoodsSeedService,
        { provide: PrismaService, useValue: prismaMock },
      ],
    }).compile();

    service = module.get<FoodsService>(FoodsService);
    seedService = module.get<FoodsSeedService>(FoodsSeedService);
  });

  describe('FoodsSeedService', () => {
    it('contains verified foods across all 4 cuisines including expanded South Indian, Tamil Nadu, fruit, and snack catalog', () => {
      expect(FOOD_CATALOG_SEED.length).toBeGreaterThanOrEqual(410);
      const southIndianCount = FOOD_CATALOG_SEED.filter(
        (f) => f.cuisine === FoodCuisine.SOUTH_INDIAN,
      ).length;
      const fruitsCount = FOOD_CATALOG_SEED.filter(
        (f) => f.category === 'FRUIT',
      ).length;
      const southIndianSnacksCount = FOOD_CATALOG_SEED.filter(
        (f) =>
          f.cuisine === FoodCuisine.SOUTH_INDIAN && f.category === 'SNACK',
      ).length;
      expect(southIndianCount).toBeGreaterThanOrEqual(320);
      expect(fruitsCount).toBeGreaterThanOrEqual(40);
      expect(southIndianSnacksCount).toBeGreaterThanOrEqual(65);
      const cuisines = new Set(FOOD_CATALOG_SEED.map((f) => f.cuisine));
      expect(cuisines).toEqual(
        new Set([
          FoodCuisine.SOUTH_INDIAN,
          FoodCuisine.NORTH_INDIAN,
          FoodCuisine.PAN_INDIAN,
          FoodCuisine.GLOBAL,
        ]),
      );
      expect(new Set(FOOD_CATALOG_SEED.map((f) => f.seedKey)).size).toBe(
        FOOD_CATALOG_SEED.length,
      );
      expect(
        new Set(FOOD_CATALOG_SEED.map((f) => f.name.toLowerCase())).size,
      ).toBe(FOOD_CATALOG_SEED.length);
      const extraKeys = new Set(SOUTH_INDIAN_EXTRA_FOODS_SEED.map((f) => f.seedKey));
      const fruitSnackKeys = new Set(FRUITS_AND_SI_SNACKS_SEED.map((f) => f.seedKey));
      const tamilNaduKeys = new Set(TAMIL_NADU_EXTRA_FOODS_SEED.map((f) => f.seedKey));
      for (const item of FOOD_CATALOG_SEED) {
        const availableCarbs = Math.max(
          0,
          item.carbsPer100g - (item.fiberPer100g ?? 0),
        );
        const atwaterAvailable =
          item.proteinPer100g * 4 + availableCarbs * 4 + item.fatPer100g * 9;
        const atwaterTotal =
          item.proteinPer100g * 4 + item.carbsPer100g * 4 + item.fatPer100g * 9;
        if (extraKeys.has(item.seedKey) || tamilNaduKeys.has(item.seedKey)) {
          expect(
            Math.abs(item.caloriesPer100g - atwaterTotal),
          ).toBeLessThanOrEqual(18);
        } else if (fruitSnackKeys.has(item.seedKey)) {
          const minDiff = Math.min(
            Math.abs(item.caloriesPer100g - atwaterTotal),
            Math.abs(item.caloriesPer100g - atwaterAvailable),
          );
          expect(minDiff).toBeLessThanOrEqual(20);
        } else {
          const minDiff = Math.min(
            Math.abs(item.caloriesPer100g - atwaterTotal),
            Math.abs(item.caloriesPer100g - atwaterAvailable),
          );
          expect(minDiff).toBeLessThanOrEqual(25);
        }
        expect(item.commonServings.length).toBeGreaterThanOrEqual(1);
        expect(
          item.commonServings.some((s) => s.grams > 0 && s.isDefault),
        ).toBe(true);
      }
    });

    it('skips auto-seeding in test environment during onModuleInit', async () => {
      const prevEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'test';
      await seedService.onModuleInit();
      expect(prismaMock.foodCatalogItem.upsert).not.toHaveBeenCalled();
      process.env.NODE_ENV = prevEnv;
    });

    it('upserts every seed item idempotently by seedKey when invoked', async () => {
      prismaMock.foodCatalogItem.upsert.mockResolvedValue({ id: globalFoodId });
      const count = await seedService.seedFoodCatalog();
      expect(count).toBe(FOOD_CATALOG_SEED.length);
      expect(prismaMock.foodCatalogItem.upsert).toHaveBeenCalledTimes(
        FOOD_CATALOG_SEED.length,
      );
    });
  });

  describe('searchFoods', () => {
    it('filters visible items, matches aliases case-insensitively, and respects profile allergies', async () => {
      const peanutItem = makeCatalogRow({
        id: '55555555-5555-4555-8555-555555555555',
        seedKey: 'kanda-poha',
        name: 'Kanda Poha',
        aliases: ['Aval', 'Beaten Rice'],
        allergens: ['PEANUTS'],
      });
      const safeItem = makeCatalogRow();

      prismaMock.foodCatalogItem.findMany.mockResolvedValue([peanutItem, safeItem]);
      prismaMock.userProfile.findUnique.mockResolvedValue({
        allergies: ['PEANUTS'],
        dietaryPreferences: ['VEGETARIAN'],
        regionalCuisine: FoodCuisine.NORTH_INDIAN,
      });

      const res = await service.searchFoods(userId, {
        q: 'toor dal',
        respectProfile: true,
      });

      expect(res.items).toHaveLength(1);
      expect(res.items[0].id).toBe(globalFoodId);
      expect(res.meta).toEqual({ total: 1, limit: 25, offset: 0 });
      expect(res.appliedFilters).toEqual({
        excludedAllergens: ['PEANUTS'],
        dietaryPreferences: ['VEGETARIAN'],
        regionalCuisine: FoodCuisine.NORTH_INDIAN,
      });

      const findCall = prismaMock.foodCatalogItem.findMany.mock.calls[0][0];
      expect(findCall.where.AND).toContainEqual({
        OR: [{ createdByUserId: null }, { createdByUserId: userId }],
      });
    });

    it('matches plural category queries such as fruits and snacks', async () => {
      const fruitRow = makeCatalogRow({
        id: '66666666-6666-4666-8666-666666666666',
        seedKey: 'mango-alphonso-ripe',
        name: 'Ripe Mango',
        aliases: ['Aam'],
        category: 'FRUIT',
      });
      prismaMock.foodCatalogItem.findMany.mockResolvedValue([fruitRow]);
      prismaMock.userProfile.findUnique.mockResolvedValue({
        allergies: [],
        dietaryPreferences: [],
        regionalCuisine: null,
      });

      const res = await service.searchFoods(userId, { q: 'fruits' });
      expect(res.items).toHaveLength(1);
      expect(res.items[0].name).toBe('Ripe Mango');
    });
  });

  describe('createCustomFood & deleteCustomFood', () => {
    it('creates private unverified custom food preserving null micronutrients', async () => {
      prismaMock.foodCatalogItem.create.mockImplementation(async ({ data }: any) => ({
        id: customFoodId,
        ...data,
      }));

      const created = await service.createCustomFood(userId, {
        name: 'My Oats Bowl',
        caloriesPer100g: 150,
        proteinPer100g: 6,
        carbsPer100g: 25,
        fatPer100g: 3,
      });

      expect(created.createdByUserId).toBe(userId);
      expect(created.isVerified).toBe(false);
      expect(created.isCustom).toBe(true);
      expect(created.fiberPer100g).toBeNull();
      expect(created.sugarPer100g).toBeNull();
      expect(created.sodiumMgPer100g).toBeNull();
    });

    it('rejects deleting global catalog food with ForbiddenException (403)', async () => {
      prismaMock.foodCatalogItem.findUnique.mockResolvedValue({
        id: globalFoodId,
        createdByUserId: null,
      });

      await expect(service.deleteCustomFood(userId, globalFoodId)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('rejects deleting another user custom food with NotFoundException (404)', async () => {
      prismaMock.foodCatalogItem.findUnique.mockResolvedValue({
        id: customFoodId,
        createdByUserId: otherUserId,
      });

      await expect(service.deleteCustomFood(userId, customFoodId)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('deletes owned custom food cleanly', async () => {
      prismaMock.foodCatalogItem.findUnique.mockResolvedValue({
        id: customFoodId,
        createdByUserId: userId,
      });
      prismaMock.foodCatalogItem.deleteMany.mockResolvedValue({ count: 1 });

      const res = await service.deleteCustomFood(userId, customFoodId);
      expect(res).toEqual({ deleted: true, id: customFoodId });
    });
  });

  describe('toggleFavorite', () => {
    it('throws 404 when food item is private to another user', async () => {
      prismaMock.foodCatalogItem.findFirst.mockResolvedValue(null);

      await expect(
        service.toggleFavorite(userId, customFoodId, { isFavorite: true }),
      ).rejects.toThrow(NotFoundException);
    });

    it('toggles favorite state when explicit value omitted', async () => {
      prismaMock.foodCatalogItem.findFirst.mockResolvedValue({ id: globalFoodId });
      prismaMock.userFoodPreference.findUnique.mockResolvedValue({ isFavorite: false });
      prismaMock.userFoodPreference.upsert.mockResolvedValue({
        foodItemId: globalFoodId,
        isFavorite: true,
      });

      const res = await service.toggleFavorite(userId, globalFoodId, {});
      expect(res).toEqual({ foodItemId: globalFoodId, isFavorite: true });
    });
  });

  describe('recipes', () => {
    it('computes per-serving macros and preserves null fiberPerServing when any ingredient lacks fiber', async () => {
      prismaMock.foodCatalogItem.count.mockResolvedValue(1);
      prismaMock.customRecipe.create.mockImplementation(async ({ data }: any) => ({
        id: '66666666-6666-4666-8666-666666666666',
        ...data,
      }));

      const recipe = await service.createRecipe(userId, {
        name: 'Dal Rice Bowl',
        servings: 2,
        ingredients: [
          {
            foodItemId: globalFoodId,
            name: 'Dal Tadka',
            grams: 200,
            calories: 224,
            protein: 11.6,
            carbs: 30.4,
            fat: 6.2,
            fiber: 6.8,
          },
          {
            name: 'Manual Ghee',
            grams: 10,
            calories: 90,
            protein: 0,
            carbs: 0,
            fat: 10,
            fiber: null,
          },
        ],
      });

      expect(recipe.caloriesPerServing).toBe(157);
      expect(recipe.proteinPerServing).toBe(5.8);
      expect(recipe.carbsPerServing).toBe(15.2);
      expect(recipe.fatPerServing).toBe(8.1);
      expect(recipe.fiberPerServing).toBeNull();
    });

    it('deletes recipe scoped to userId and returns 404 when not owned', async () => {
      prismaMock.customRecipe.deleteMany.mockResolvedValue({ count: 0 });
      await expect(service.deleteRecipe(userId, customFoodId)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('getSubstitutes', () => {
    it('returns substitutes and profile warnings via MacroSubstitutionEngine', async () => {
      const source = makeCatalogRow({
        id: globalFoodId,
        name: 'Paneer',
        allergens: ['DAIRY'],
        caloriesPer100g: 265,
        proteinPer100g: 18.3,
        carbsPer100g: 3.2,
        fatPer100g: 20.5,
      });
      const candidate = makeCatalogRow({
        id: '77777777-7777-4777-8777-777777777777',
        name: 'Firm Tofu',
        allergens: ['SOY'],
        caloriesPer100g: 144,
        proteinPer100g: 15.8,
        carbsPer100g: 2.8,
        fatPer100g: 8.7,
        dietaryTags: [DietaryTag.VEGETARIAN, DietaryTag.VEGAN, DietaryTag.DAIRY_FREE],
      });

      prismaMock.foodCatalogItem.findFirst.mockResolvedValue(source);
      prismaMock.userProfile.findUnique.mockResolvedValue({
        allergies: ['DAIRY'],
        dietaryPreferences: ['VEGETARIAN'],
        regionalCuisine: FoodCuisine.NORTH_INDIAN,
        onboardingCompletedAt: new Date(),
      });
      prismaMock.foodCatalogItem.findMany.mockResolvedValue([source, candidate]);

      const res = await service.getSubstitutes(userId, globalFoodId, {
        grams: 100,
        goal: 'protein',
      });

      expect(res.source.id).toBe(globalFoodId);
      expect(res.substitutes).toHaveLength(1);
      expect(res.substitutes[0].foodItemId).toBe(candidate.id);
      expect(res.allergenProfileIncomplete).toBe(false);
    });
  });
});
