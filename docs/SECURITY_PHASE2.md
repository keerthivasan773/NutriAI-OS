# NutriAI OS — Phase 2 Security Architecture, STRIDE Threat Model & Hardening Specification

**Scope:** Phase 2 Nutrition Engine, Custom Foods, Custom Recipes (`CustomRecipe`), `UserFoodPreference`, Nutrition Analytics, Food Search & Substitutions, and `web-app/` BFF Proxy Expansion  
**Baseline:** OpenClone 19-Point SaaS Security Baseline, STRIDE Threat Modeling & Phase 1 Security Continuity (`docs/SECURITY_PHASE1.md`)

---

## 1. Phase 2 STRIDE Threat Model & Baseline Audit

### 1.1 Assets in Scope
1. **Food Catalog & Private Custom Foods:**
   - **Global Seeded Foods (`createdByUserId === null`):** Shared read-only reference nutrition data (calories, macros, optional micronutrients, `allergens`, `regionalName`). Integrity-critical; mutable only by `ADMIN`.
   - **User Custom Foods (`createdByUserId === userId`):** Private user-authored food items scoped strictly to owner.
2. **Custom Recipes (`CustomRecipe`) & `UserFoodPreference`:** User-authored multi-ingredient recipes (`servings`, ingredient quantities) and personal favorites/usage preferences.
3. **Meal Logs, `Food` Entries & `DailyNutrition` (`backend/prisma/schema.prisma`):** Time-stamped meals (`Meal`), per-item nutrition (`Food`), and daily aggregate rollups (`DailyNutrition`).
4. **Allergy-Sensitive Substitution Engine (Safety-Critical):** Personalized food swap recommendations conditioned on `UserProfile.allergies` and `UserProfile.dietaryPreferences`.
5. **Nutrition Analytics:** Multi-day adherence, macro averages, and trend computations derived from logged `DailyNutrition` and `Meal` records.
6. **`web-app/` BFF Proxy (`web-app/src/lib/server/bff.ts` & `web-app/src/app/api/v1/[...path]/route.ts`):** Cookie-authenticated proxy forwarding `/api/v1/*` requests to NestJS.

### 1.2 Pre-Phase-2 Codebase Audit Findings (Remediated in Phase 2 Gate B/C)
1. **BFF Prefix Blocking (`/api/v1/foods/*`):** `ALLOWED_PROXY_PREFIXES` in `web-app/src/lib/server/bff.ts` currently only permits `'auth'`, `'users'`, `'nutrition'`, `'workouts'`, and `'ai'`. Requests to `/api/v1/foods/*` are rejected with `403 FORBIDDEN_PROXY_PATH` until `'foods'` is added.
2. **Unhandled `Error` Throws in `NutritionController`:** `backend/src/nutrition/nutrition.controller.ts` throws `new Error('Date is required')`, producing `500` instead of `400 BadRequestException`.
3. **Unvalidated Date Parsing in `NutritionService`:** `getMeals` and `getWater` call `targetDate.setUTCHours(0, 0, 0, 0)` without checking `isNaN(targetDate.getTime())`.
4. **DTO Bounds & Enum Gaps in `backend/src/nutrition/dto/nutrition.dto.ts`:** `CreateFoodDto` needs `{ allowNaN: false, allowInfinity: false }`, upper bounds (`@Max`), string `@MaxLength`, and `@Min(0.01)` on `servingSize`; `CreateMealDto.mealType` needs `@IsEnum(MealType)` covering all 6 meal slots (`BREAKFAST | LUNCH | EVENING_SNACK | DINNER | PRE_WORKOUT | POST_WORKOUT`); `CreateMealDto.foods` needs `@ArrayMinSize(1)` & `@ArrayMaxSize(50)`; `CreateWaterLogDto.amount` needs `@IsInt() @Min(1) @Max(10000)`.
5. **Non-Transactional `DailyNutrition` Aggregation:** `NutritionService.logMeal` inserts `Meal` + `Food` rows and updates `DailyNutrition` outside a single `prisma.$transaction(...)`.
6. **BFF Sensitive Cache Headers Scope:** `applySensitiveCacheHeaders` in `web-app/src/app/api/v1/[...path]/route.ts` should apply `Cache-Control: no-store, private` to `'nutrition'` and `'foods'` alongside `'users'`.

### 1.3 STRIDE Threat Matrix

| Category | Asset / Component | Threat Scenario | Likelihood / Impact | Required Mitigation & Control |
|---|---|---|---|---|
| **Spoofing (S)** | Nutrition & Foods APIs / BFF | Forged or missing JWT on `/api/v1/foods/*` or `/api/v1/nutrition/*`; client passing spoofed `userId` or `createdByUserId` in body/query. | High / Critical | Enforce `@UseGuards(JwtAuthGuard)` at class level on all Nutrition & Foods controllers; derive `userId` exclusively from `@CurrentUser('id')`; forbid `userId`/`createdByUserId` in DTOs (`forbidNonWhitelisted: true`). |
| **Tampering (T)** | Global Food Catalog, `CustomRecipe`, `Meal`, DTOs | `USER` modifying/deleting global seeded foods (`createdByUserId: null`); `servings <= 0` causing division-by-zero; `NaN`/`Infinity`, negative macros, invalid `MealType`, or oversized arrays; SQLi in `search?q=`. | High / High | Restrict mutations on `createdByUserId === null` to `@Roles('ADMIN')`; enforce `allowNaN: false, allowInfinity: false`, `@Min(0.01)` on `servings` and `servingSize`, `@IsEnum(MealType)`, `@ArrayMaxSize(50)`, `@MaxLength`; use Prisma parameterized `contains` + `mode: 'insensitive'` with max query length `80`. |
| **Repudiation (R)** | Meal Deletion, Catalog Admin Edits, Allergy Overrides | Unattributed deletion of logged meals or mutations to custom/recipe items. | Medium / Medium | Structured logging (`userId`, `action`, `resourceId`, `outcome`) without leaking health PII payloads. |
| **Information Disclosure (I)** | Private Custom Foods, `CustomRecipe`, `UserFoodPreference`, `Meal`, BFF Cache | BOLA/IDOR reading or substituting with another user's private `createdByUserId` food, `CustomRecipe`, `UserFoodPreference`, or `Meal`; shared proxy caching allergy-filtered responses; raw Prisma stack traces. | High / Critical | Scope private queries strictly to `userId` and food catalog reads to `OR: [{ createdByUserId: null }, { createdByUserId: userId }]`; set `Cache-Control: no-store, private` in BFF for `users`, `nutrition`, and `foods`; mask DB errors via `HttpExceptionFilter`. |
| **Denial of Service (D)** | Food Search (`search?q=`), Meal Logging, Recipe Evaluation | Unbounded `foods`/`ingredients` arrays (`>50`), long `q` strings or `limit=100000`, `0`-division crashes, or unvalidated dates causing 500s. | High / High | Enforce `@MaxLength(80)` on `q`, cap `limit <= 50`, `@ArrayMaxSize(50)`, validate dates cleanly with `BadRequestException`, and apply `ThrottlerGuard`. |
| **Elevation of Privilege (E)** | Global Seeded Foods, Allergy Safety Bypass | Normal `USER` modifying/deleting global catalog entries (`createdByUserId: null`); client request overriding/clearing `UserProfile.allergies` during substitution lookup. | High / Critical (Safety) | Enforce `RolesGuard` + `@Roles('ADMIN')` for global food mutations; always load `UserProfile.allergies` server-side from DB; client filters can only narrow further, never remove profile allergies. |

---

## 2. Backend Hardening Requirements (NestJS + Prisma)

### 2.1 Tenant Isolation, BOLA Prevention & Catalog RBAC
- **`Meal` Delete (`DELETE /api/v1/nutrition/meals/:mealId`):** Execute `deleteMany({ where: { id: mealId, userId } })` inside `prisma.$transaction(...)`; return `404 Not Found` if `count === 0`, then recompute `DailyNutrition` for that meal's UTC day.
- **`CustomRecipe` & `UserFoodPreference` CRUD:** Scope every query/mutation strictly to `userId` (`@CurrentUser('id')`).
- **Food Catalog Visibility (`createdByUserId` Isolation):** Search, lookup, recipe ingredients, and substitution candidates must filter `OR: [{ createdByUserId: null }, { createdByUserId: userId }]`.
- **Global Seeded Foods Protection (`createdByUserId === null`):** Standard `USER` cannot update or delete global seeded items (`403 Forbidden` / `404` on non-owned delete); require `@Roles('ADMIN')` for global mutations.
- **Route Param Validation:** Enforce `ParseUUIDPipe` on `:mealId`, `:foodItemId`, `:recipeId`, `:id`.

### 2.2 Allergy & Dietary Safety in Food Substitutions (Safety-Critical)
- Load `UserProfile.allergies` and `UserProfile.dietaryPreferences` server-side from PostgreSQL.
- Exclude candidates matching any normalized allergy token (case-insensitive substring & stem/token match, e.g., `peanut`/`peanuts`, `dairy`/`milk`/`paneer`/`curd`/`ghee`/`whey`) across `allergens[]`, `name`, and `regionalName`.
- Exclude the source food itself and any private custom food belonging to another user.
- Include explicit `allergenProfileIncomplete: boolean` and `allergenWarning: string | null` whenever user allergy profile is missing/empty (`onboardingCompletedAt === null`) or candidate metadata is incomplete.

### 2.3 Input Validation, Zero-Division & Epistemic Integrity
- All numeric inputs enforce `@IsNumber({ allowNaN: false, allowInfinity: false })`; `servings >= 0.01` and `servingSize >= 0.01` prevent `0`-division.
- `fiber`, `sugar`, `sodium` remain `null` when unmeasured (never coerced to `0`).
- `GET /api/v1/nutrition/analytics` returns `hasSufficientData: false` (`insufficientData: true`, null trend rates/scores) whenever `< 2` days have logged meals in the window.

---

## 3. Frontend & BFF Hardening Requirements (`web-app/`)

1. Update `ALLOWED_PROXY_PREFIXES` in `web-app/src/lib/server/bff.ts` to `new Set(['auth', 'users', 'nutrition', 'workouts', 'ai', 'foods'])` while preserving `validateProxyPath`, `validateCsrfOrigin`, and single-flight refresh locking.
2. Extend `applySensitiveCacheHeaders` in `web-app/src/app/api/v1/[...path]/route.ts` to cover `'users'`, `'nutrition'`, and `'foods'`.
3. Render `null` micronutrients strictly as `--` (never `0g`), `< 2` logged days analytics strictly as an insufficient-data prompt, and always surface `allergenWarning` on substitution sheets.

---

## 4. Mandatory Phase 2 Gate B/C Security Checklist (`G2-1` .. `G2-8`)

| Gate ID | Verification Requirement | Status |
|---|---|---|
| **G2-1** | Unauthenticated `/api/v1/foods/*` & `/api/v1/nutrition/*` -> `401`; BFF permits `foods`, blocks traversal (`..`/`%2e`) -> `400`, blocks non-allowlisted prefix -> `403`, blocks cross-origin CSRF mutations -> `403`. | `[x]` |
| **G2-2** | BOLA/IDOR isolation verified across `Meal` deletion, private custom `FoodCatalogItem`, `CustomRecipe`, and `UserFoodPreference` (`403`/`404`). | `[x]` |
| **G2-3** | Global seeded foods (`createdByUserId: null`) reject `USER` mutations (`403`/`404`). | `[x]` |
| **G2-4** | Substitution engine strictly filters `UserProfile.allergies` & `dietaryPreferences` (including compound plant foods like `"Peanut Butter"` / `"Almond Milk"`) and surfaces `allergenWarning` when profile/metadata is incomplete. | `[x]` |
| **G2-5** | `NaN`, `Infinity`, negatives, `servings <= 0`, `servingSize <= 0`, invalid `MealType`, and malformed dates return `400 Bad Request`; `Meal` create/delete & `DailyNutrition` update run in `$transaction`. | `[x]` |
| **G2-6** | Search `q > 80`, `limit > 50`, `foods.length > 50` return `400`; SQLi strings in `search?q=` safely handled by Prisma parameterized queries. | `[x]` |
| **G2-7** | Omitted `fiber`/`sugar`/`sodium` remain `null` and render `--`; `< 2` logged days analytics return `hasSufficientData: false` (`insufficientData: true`) with zero fake scores. | `[x]` |
| **G2-8** | BFF `/foods/*` & `/nutrition/*` responses carry `Cache-Control: no-store, private`; DB errors masked via `HttpExceptionFilter`. | `[x]` |

> **Verification Evidence:** Verified post-remediation via `backend/` unit tests (`13/13` suites, `84/84` tests), live PostgreSQL Supertest E2E (`test/phase2-nutrition.e2e-spec.ts` + `test/phase1-onboarding.e2e-spec.ts`: `2/2` suites, `13/13` tests), `web-app/` Vitest (`7/7` files, `32/32` tests including `bff.test.ts`), secret/anti-slop scan (`0` hits), and live `390x844` mobile browser E2E walkthrough.
