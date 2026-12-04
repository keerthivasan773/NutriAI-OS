# NutriAI OS — Phase 2 Architecture Specification (`ARCHITECTURE_PHASE2.md`)

**Status:** `APPROVED_GATE_A`  
**Scope:** Phase 2 — Nutrition Engine (`M3`), Indian + Global Food Catalog (`M4 Core`), Custom Recipes, Macro Substitution Engine, Nutrition Analytics & Goal Tuning  
**Supersedes / Extends:** [ARCHITECTURE_PHASE1.md](ARCHITECTURE_PHASE1.md)  
**Security Alignment:** [SECURITY_PHASE2.md](SECURITY_PHASE2.md)  
**Target Codebases:**
- `backend/` — NestJS `11.0.1` + Prisma `6.19.3` + PostgreSQL
- `web-app/` — Next.js `16.4.6` App Router + React `19.3.0` + TanStack Query `^5.90.0` + Zustand `^5.0.8` + Zod `^4.1.12`

---

## 1. Executive Summary & Architectural Principles

Phase 2 upgrades NutriAI OS from basic manual calorie entry into a deterministic, culturally grounded **Indian + Global Nutrition Engine** while preserving **100% backward compatibility** with Phase 0/1 endpoints, database tables, and existing clients (`nutriai_os/` and `web-app/`).

### Key Architectural Invariants
1. **Modular Monolith Extension:** Food Catalog, Custom Recipes, Favorites/Recents, and Macro Substitutions live in `FoodsModule` (`backend/src/foods/`) alongside the extended `NutritionModule` (`backend/src/nutrition/`).
2. **Snapshot Integrity on Meal Logs:** When a catalog food or recipe is logged into a meal, its resolved macros (`calories`, `protein`, `carbs`, `fat`, `fiber`, `sugar`, `sodium`) are materialized onto `Food` at log time. Subsequent edits or deletions of `FoodCatalogItem` or `CustomRecipe` never mutate historical meal logs (`onDelete: SetNull`).
3. **100% Backward-Compatible API Shapes:**
   - `NutritionService` continues mapping `Food.carbs` (DB) → `carbohydrates` (JSON response) on read, while `CreateFoodDto` continues accepting `carbs` on write.
   - New `Food` fields (`fiber`, `sugar`, `sodium`, `catalogItemId`) are nullable in PostgreSQL and optional on responses.
4. **Epistemic Honesty (Micronutrients & Analytics):**
   - Omitted micronutrients (`fiber`, `sugar`, `sodium`) remain `null` in PostgreSQL `Food` rows (never coerced to `0`), and daily summary fields `totalFiber`, `totalSugar`, `totalSodium` return `number | null` (`null` when zero logged foods for that day measured them).
   - `GET /api/v1/nutrition/analytics` aggregates strictly over real persisted `Meal` and `WaterLog` rows, enforces `hasSufficientData: daysLogged >= 2` (aligned with `PRD_PHASE2.md` and `SECURITY_PHASE2.md`), and withholds synthetic adherence/trend scores when `< 2` days are logged.
5. **BFF Allowlist & Cache Privacy:** `web-app/src/lib/server/bff.ts` (`ALLOWED_PROXY_PREFIXES`) adds `'foods'`, and `web-app/src/app/api/v1/[...path]/route.ts` sets `Cache-Control: no-store, private` on `users`, `nutrition`, and `foods`.

---

## 2. Architecture Decision Records (ADRs)

1. **ADR-P2-001 (`FoodsModule` + `NutritionModule` Boundary):** Dedicated `FoodsModule` handles food search, private custom foods, favorites/recents, custom recipes, and substitutions; `NutritionModule` owns daily totals, 6-slot meal logging/deletion (`prisma.$transaction`), analytics, and `NutritionGoal` updates.
2. **ADR-P2-002 (Snapshot Macros + `SetNull`):** `Food` stores snapshot values and nullable `catalogItemId` (`onDelete: SetNull`) so deleting a custom food never corrupts historical daily summaries.
3. **ADR-P2-003 (Idempotent `seedKey` Upsert):** Global seeded foods (`createdByUserId: null`) use unique kebab-case `seedKey` identifiers for idempotent upserts without breaking `UserFoodPreference` or `Food.catalogItemId` foreign keys.
4. **ADR-P2-004 (`MacroSubstitutionEngine` Pure Domain):** Pure TypeScript domain module (`backend/src/foods/domain/macro-substitution.ts`) performs deterministic allergy filtering, dietary tag filtering, and gram scaling rounded to `5g` increments (`25g..500g`).

---

## 3. Additive Prisma Schema (`backend/prisma/schema.prisma`)

### 3.1 New Enums
- `FoodCuisine`: `SOUTH_INDIAN`, `NORTH_INDIAN`, `PAN_INDIAN`, `GLOBAL`
- `DietaryTag`: `VEGETARIAN`, `VEGAN`, `EGGETARIAN`, `NON_VEG`, `GLUTEN_FREE`, `DAIRY_FREE`, `HIGH_PROTEIN`
- `MealType`: `BREAKFAST`, `LUNCH`, `EVENING_SNACK`, `DINNER`, `PRE_WORKOUT`, `POST_WORKOUT`

### 3.2 Extensions to Existing Models
- `User`: add `foodCatalogItems FoodCatalogItem[]`, `foodPreferences UserFoodPreference[]`, `customRecipes CustomRecipe[]`.
- `Meal` & `WaterLog`: add `@@index([userId, timestamp])`.
- `DailyNutrition`: add `fiber Float?` (nullable / optional measured sum).
- `Food`: add `fiber Float?`, `sugar Float?`, `sodium Float?`, `catalogItemId String? @db.Uuid`, optional relation `catalogItem FoodCatalogItem? @relation(..., onDelete: SetNull)`, and indexes `[mealId]`, `[catalogItemId]`.

### 3.3 New Models
- **`FoodCatalogItem`:** `id`, `seedKey String? @unique`, `createdByUserId String? @db.Uuid` (`onDelete: Cascade`), `name`, `aliases String[]`, `cuisine FoodCuisine`, `category`, `barcode String? @unique`, `caloriesPer100g`, `proteinPer100g`, `carbsPer100g`, `fatPer100g`, `fiberPer100g Float?`, `sugarPer100g Float?`, `sodiumMgPer100g Float?`, `allergens String[]`, `dietaryTags String[]`, `commonServings Json`, `isVerified Boolean @default(false)`, timestamps, indexes on `[createdByUserId]`, `[cuisine]`, `[name]`, `[createdByUserId, name]`.
- **`UserFoodPreference`:** `id`, `userId`, `foodItemId`, `isFavorite`, `useCount`, `lastUsedAt?`, `@@unique([userId, foodItemId])`, indexes `[userId, isFavorite]`, `[userId, lastUsedAt]`.
- **`CustomRecipe`:** `id`, `userId`, `name`, `servings Float @default(1)`, `instructions String?`, `ingredients Json`, `caloriesPerServing`, `proteinPerServing`, `carbsPerServing`, `fatPerServing`, `fiberPerServing Float?`, index `[userId, updatedAt]`.

---

## 4. Backend Modules & API Surface (`backend/src/`)

### 4.1 Seeded Dataset (`backend/src/foods/data/food-catalog.seed.ts` & `foods-seed.service.ts`)
- ~70 curated verified Indian & global staples (`SOUTH_INDIAN`, `NORTH_INDIAN`, `PAN_INDIAN`, `GLOBAL`) with `aliases` (regional names), canonical `allergens`, `dietaryTags`, household `commonServings` (`1 katori`, `1 roti`, `1 idli`, `1 dosa`, `1 tbsp`, `1 scoop`, `100g`), and `isVerified: true`.
- Idempotent upsert by `seedKey` on module init (skipped when `NODE_ENV === 'test'` or `AUTO_SEED_FOOD_CATALOG === 'false'`).

### 4.2 `FoodsController` (`@Controller('api/v1/foods')`, `@UseGuards(JwtAuthGuard)`)
- `GET /search`: `q?` (max 80), `cuisine?`, `dietaryTag?`, `favoritesOnly?`, `recentOnly?`, `respectProfile?`, `limit?` (1..50, def 25), `offset?`. Returns `{ items, meta, appliedFilters }`. Strictly scoped `createdByUserId IS NULL OR createdByUserId = userId`.
- `POST /custom`: (`IdempotencyService`) creates private custom food (`createdByUserId = userId`, `isVerified = false`).
- `DELETE /custom/:id` (`ParseUUIDPipe`): deletes strictly `{ id, createdByUserId: userId }` (`403` on global `createdByUserId === null`, `404` if missing/other user).
- `POST /favorites/:foodItemId` (`ParseUUIDPipe`): toggles/sets `isFavorite` for visible catalog items.
- `GET /recipes`, `POST /recipes` (`IdempotencyService`), `DELETE /recipes/:id` (`ParseUUIDPipe`): strict `userId` scoping, server-computed per-serving macros (`servings >= 0.01`).
- `GET /:foodItemId/substitutes` (`ParseUUIDPipe`): runs `MacroSubstitutionEngine` using DB `UserProfile.allergies` & `dietaryPreferences`, returning `substitutes`, `allergenProfileIncomplete`, `allergenWarning`, `appliedFilters`.

### 4.3 Extended `NutritionController` (`@Controller('api/v1/nutrition')`, `@UseGuards(JwtAuthGuard)`)
- `GET /daily?date=`: fixes raw `Error` -> `BadRequestException` (400), preserves all Phase 1 fields, adds `remaining`, nullable `totalFiber` / `totalSugar` / `totalSodium`, and `catalogItemId`/`fiber`/`sugar`/`sodium` on foods.
- `GET /meals?date=`, `GET /water?date=`: validates date format cleanly (`BadRequestException` 400).
- `POST /meals`: `@IsEnum(MealType)` (6 meal slots), `@ArrayMinSize(1) @ArrayMaxSize(50)`, `allowNaN: false, allowInfinity: false`, atomic `prisma.$transaction` creating `Meal` + `Food[]`, updating `UserFoodPreference`, and recomputing `DailyNutrition`.
- `DELETE /meals/:mealId` (`ParseUUIDPipe`): owner-scoped delete inside `prisma.$transaction` + atomic `DailyNutrition` recalculation.
- `GET /analytics?range=7d|30d`: aggregates real `Meal`, `WaterLog`, and `NutritionGoal` over window; returns `daysLogged`, `hasSufficientData: daysLogged >= 2`, `insufficientData: daysLogged < 2`, averages over logged days only, `adherencePct`, `proteinConsistencyPct`, `macroSplitPct`, `dailySeries`.
- `PUT /goals`: updates `NutritionGoal` enforcing sex/age-aware minimum calorie floors from `MetabolicCalculator` and syncing active `TransformationGoal`.

---

## 5. Frontend Architecture (`web-app/src/`)

- **BFF (`lib/server/bff.ts` & `app/api/v1/[...path]/route.ts`):** Add `'foods'` to `ALLOWED_PROXY_PREFIXES` and extend `no-store, private` headers to `'nutrition'` and `'foods'`.
- **Contracts & Client (`lib/contracts/api.ts`, `lib/api/client.ts`):** Strict Zod schemas + typed `nutriApi` methods (`carbs` outgoing payload, `carbohydrates` read response, optional nullable micronutrients).
- **Pure Math (`lib/nutrition-math.ts`):** Household serving scaler, meal total aggregator, macro split calculator, honest `--` formatter.
- **Hooks (`hooks/use-nutrition.ts`):** TanStack Query hooks + optimistic mutations (`logMeal`, `deleteMeal`, `logWater`, `toggleFavoriteFood`, recipes, goal edits).
- **Modular UI (`components/nutrition/` + `app/nutrition/page.tsx`):**
  - 3 mobile-friendly sub-tabs: **Today**, **Recipes**, **Analytics**
  - `MacroRingSummary` (Remaining + Consumed KPIs + Goal Edit trigger)
  - `MealBuilderForm` + `FoodSearchDrawer` (debounced search, Indian/Global/Favorites/Recents/Custom chips, `commonServings` picker, quantity scaler, quick manual entry, custom food creator)
  - `SubstitutePanel` (allergen-safe swaps + warning banner + 1-tap swap)
  - `MealTimeline` (6 meal slots grouped cleanly, delete action, honest `--` micronutrients)
  - `CustomRecipeManager` + `NutritionAnalyticsPanel` (`7d`/`30d` charts + `< 2` days honest insufficient-data state) + `NutritionGoalModal`.
