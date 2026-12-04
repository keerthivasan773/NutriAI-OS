import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request = require('supertest');
import { AppModule } from '../src/app.module';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { FoodsSeedService } from '../src/foods/foods-seed.service';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Phase 2 Nutrition Engine, Indian Food Catalog, Recipes, Analytics & Substitutions (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let seedService: FoodsSeedService;

  const ts = Date.now();
  const emailA = `phase2_e2e_a_${ts}@example.com`;
  const emailB = `phase2_e2e_b_${ts}@example.com`;
  const password = 'StrongPassword!2026';

  let tokenA = '';
  let tokenB = '';
  let seededDalId = '';
  let seededPaneerId = '';
  let customFoodIdA = '';
  let recipeIdA = '';
  let loggedMealIdA = '';

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalFilters(new HttpExceptionFilter());
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();

    prisma = app.get<PrismaService>(PrismaService);
    seedService = app.get<FoodsSeedService>(FoodsSeedService);
    await seedService.seedFoodCatalog();
  });

  afterAll(async () => {
    await prisma.user.deleteMany({
      where: { email: { in: [emailA, emailB] } },
    });
    await app.close();
  });

  it('G2-1: rejects unauthenticated requests to /api/v1/foods/* and /api/v1/nutrition/* with 401', async () => {
    await request(app.getHttpServer()).get('/api/v1/foods/search?q=dal').expect(401);
    await request(app.getHttpServer()).get('/api/v1/nutrition/analytics?range=7d').expect(401);
    await request(app.getHttpServer()).put('/api/v1/nutrition/goals').send({}).expect(401);
  });

  it('registers two users and completes User A onboarding with DAIRY & PEANUTS allergies', async () => {
    const chalA = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ name: 'Phase2 User A', email: emailA, password })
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
      .send({ name: 'Phase2 User B', email: emailB, password })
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
      .set('x-idempotency-key', `p2-ob-${ts}`)
      .send({
        age: 28,
        sex: 'MALE',
        heightCm: 176,
        currentWeightKg: 80,
        targetWeightKg: 74,
        activityLevel: 'MODERATELY_ACTIVE',
        experienceLevel: 'INTERMEDIATE',
        trainingEnvironment: 'GYM',
        availableEquipment: ['DUMBBELLS'],
        dietaryPreferences: ['VEGETARIAN'],
        allergies: ['DAIRY', 'PEANUTS'],
        regionalCuisine: 'NORTH_INDIAN',
        sleepTargetHours: 7.5,
        wakeTime: '06:30',
        bedTime: '22:30',
        weightUnit: 'KG',
        lengthUnit: 'CM',
        goalType: 'FAT_LOSS',
        targetRateKgPerWeek: -0.5,
      })
      .expect(201);
  });

  it('G2-6 & AC-P2-001: searches seeded Indian catalog safely and rejects invalid SQLi/oversized params', async () => {
    const searchRes = await request(app.getHttpServer())
      .get('/api/v1/foods/search?q=dal&cuisine=NORTH_INDIAN')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);

    expect(searchRes.body.items.length).toBeGreaterThanOrEqual(1);
    const dalItem = searchRes.body.items.find((i: any) =>
      String(i.name).toLowerCase().includes('dal tadka'),
    );
    expect(dalItem).toBeDefined();
    seededDalId = dalItem.id;

    // Raw catalog lookup for Paneer (respectProfile=false) to test substitution exclusion later
    const paneerRes = await request(app.getHttpServer())
      .get('/api/v1/foods/search?q=paneer&respectProfile=false')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    const paneerItem = paneerRes.body.items.find((i: any) =>
      String(i.name).toLowerCase().includes('paneer (indian cottage cheese)'),
    );
    expect(paneerItem).toBeDefined();
    seededPaneerId = paneerItem.id;

    // SQL injection query executes safely via Prisma parameterized filters
    await request(app.getHttpServer())
      .get('/api/v1/foods/search?q=' + encodeURIComponent("' OR 1=1; --"))
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);

    // Oversized search query rejected cleanly (400)
    await request(app.getHttpServer())
      .get(`/api/v1/foods/search?q=${'a'.repeat(85)}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(400);
  });

  it('G2-2 & G2-3: enforces private custom food isolation and protects global seeded catalog (403)', async () => {
    const createRes = await request(app.getHttpServer())
      .post('/api/v1/foods/custom')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('x-idempotency-key', `p2-cf-${ts}`)
      .send({
        name: 'Homemade Secret Sprout Salad',
        cuisine: 'PAN_INDIAN',
        category: 'CUSTOM',
        caloriesPer100g: 120,
        proteinPer100g: 9,
        carbsPer100g: 18,
        fatPer100g: 1.5,
        commonServings: [{ label: '1 bowl', unit: 'bowl', grams: 150, isDefault: true }],
      })
      .expect(201);
    customFoodIdA = createRes.body.id;

    // User B cannot see User A's private custom food
    const searchB = await request(app.getHttpServer())
      .get('/api/v1/foods/search?q=Homemade%20Secret%20Sprout&customOnly=true')
      .set('Authorization', `Bearer ${tokenB}`)
      .expect(200);
    expect(searchB.body.items).toHaveLength(0);

    // User B cannot delete User A's custom food
    await request(app.getHttpServer())
      .delete(`/api/v1/foods/custom/${customFoodIdA}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .expect(404);

    // Standard USER cannot delete global seeded food (403 Forbidden)
    await request(app.getHttpServer())
      .delete(`/api/v1/foods/custom/${seededDalId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(403);
  });

  it('AC-P2-004 & AC-P2-005 & G2-5: manages favorites, recipes, and rejects zero-division/NaN inputs', async () => {
    const favRes = await request(app.getHttpServer())
      .post(`/api/v1/foods/favorites/${seededDalId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ isFavorite: true })
      .expect(200);
    expect(favRes.body.isFavorite).toBe(true);

    // Zero servings rejected (400)
    await request(app.getHttpServer())
      .post('/api/v1/foods/recipes')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        name: 'Divide Zero Recipe',
        servings: 0,
        ingredients: [{ name: 'Rice', grams: 100, calories: 130, protein: 2.7, carbs: 28, fat: 0.3 }],
      })
      .expect(400);

    const recipeRes = await request(app.getHttpServer())
      .post('/api/v1/foods/recipes')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('x-idempotency-key', `p2-rec-${ts}`)
      .send({
        name: 'Dal Bowl Combo',
        servings: 2,
        ingredients: [
          {
            foodItemId: seededDalId,
            name: 'Dal Tadka',
            grams: 300,
            calories: 336,
            protein: 17.4,
            carbs: 45.6,
            fat: 9.3,
            fiber: 10.2,
          },
        ],
      })
      .expect(201);
    recipeIdA = recipeRes.body.id;
    expect(recipeRes.body.caloriesPerServing).toBe(168);

    // User B cannot delete User A's recipe
    await request(app.getHttpServer())
      .delete(`/api/v1/foods/recipes/${recipeIdA}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .expect(404);
  });

  it('G2-4: excludes DAIRY and PEANUTS allergens cleanly on food substitutions', async () => {
    const subRes = await request(app.getHttpServer())
      .get(`/api/v1/foods/${seededPaneerId}/substitutes?grams=100&goal=protein`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);

    expect(subRes.body.substitutes.length).toBeGreaterThan(0);
    for (const sub of subRes.body.substitutes) {
      expect(sub.allergens).not.toContain('DAIRY');
      expect(sub.allergens).not.toContain('PEANUTS');
      expect(sub.dietaryTags).not.toContain('NON_VEG');
      expect(sub.dietaryTags).not.toContain('EGGETARIAN');
      expect(sub.foodItem).toBeDefined();
      expect(sub.recommendedGrams).toBeGreaterThanOrEqual(25);
    }
  });

  it('G2-5, G2-7 & AC-P2-002/003/007/008: validates dates/meals, updates preferences, enforces honest analytics & deletes meals atomically', async () => {
    // Missing date returns 400 (no longer 500)
    await request(app.getHttpServer())
      .get('/api/v1/nutrition/daily')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(400);

    // Invalid mealType enum rejected 400
    await request(app.getHttpServer())
      .post('/api/v1/nutrition/meals')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        mealType: 'MIDNIGHT_PIZZA',
        timestamp: '2026-12-01T12:00:00.000Z',
        foods: [{ name: 'Apple', calories: 95, protein: 0.5, carbs: 25, fat: 0.3, servingSize: 1, servingUnit: 'medium' }],
      })
      .expect(400);

    // Log Meal Day 1 (quick log omitting fiber/sugar/sodium -> null preserved)
    const meal1 = await request(app.getHttpServer())
      .post('/api/v1/nutrition/meals')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('x-idempotency-key', `p2-m1-${ts}`)
      .send({
        mealType: 'EVENING_SNACK',
        timestamp: '2026-12-01T17:00:00.000Z',
        foods: [
          {
            name: 'Quick Fruit Snack',
            calories: 200,
            protein: 2,
            carbs: 48,
            fat: 0.5,
            servingSize: 1,
            servingUnit: 'serving',
          },
        ],
      })
      .expect(201);
    loggedMealIdA = meal1.body.id;

    const daily1 = await request(app.getHttpServer())
      .get('/api/v1/nutrition/daily?date=2026-12-01')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(daily1.body.summary.totalFiber).toBeNull();
    expect(daily1.body.summary.totalSugar).toBeNull();
    expect(daily1.body.summary.totalSodium).toBeNull();

    // Only 1 logged day -> analytics returns insufficientData: true
    const analytics1 = await request(app.getHttpServer())
      .get('/api/v1/nutrition/analytics?range=7d&endDate=2026-12-02')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(analytics1.body.daysLogged).toBe(1);
    expect(analytics1.body.hasSufficientData).toBe(false);
    expect(analytics1.body.insufficientData).toBe(true);
    expect(analytics1.body.adherencePct).toBeNull();

    // Log Meal Day 2 referencing catalogItemId -> updates useCount & unlocks analytics
    await request(app.getHttpServer())
      .post('/api/v1/nutrition/meals')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('x-idempotency-key', `p2-m2-${ts}`)
      .send({
        mealType: 'POST_WORKOUT',
        timestamp: '2026-12-02T11:00:00.000Z',
        foods: [
          {
            catalogItemId: seededDalId,
            name: 'Dal Tadka',
            calories: 336,
            protein: 17.4,
            carbs: 45.6,
            fat: 9.3,
            fiber: 10.2,
            servingSize: 2,
            servingUnit: 'katori',
          },
        ],
      })
      .expect(201);

    const analytics2 = await request(app.getHttpServer())
      .get('/api/v1/nutrition/analytics?range=7d&endDate=2026-12-02')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(analytics2.body.daysLogged).toBe(2);
    expect(analytics2.body.hasSufficientData).toBe(true);
    expect(analytics2.body.averageCalories).toBe(268);

    // Unsafe calorie floor on PUT /nutrition/goals rejected 400
    await request(app.getHttpServer())
      .put('/api/v1/nutrition/goals')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ calories: 900, protein: 120, carbohydrates: 100, fat: 30, water: 2500 })
      .expect(400);

    // User B cannot delete User A's meal; User A deletes it atomically
    await request(app.getHttpServer())
      .delete(`/api/v1/nutrition/meals/${loggedMealIdA}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .expect(404);

    const delRes = await request(app.getHttpServer())
      .delete(`/api/v1/nutrition/meals/${loggedMealIdA}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(delRes.body.deleted).toBe(true);
    expect(delRes.body.summary.totalCalories).toBe(0);
  });
});
