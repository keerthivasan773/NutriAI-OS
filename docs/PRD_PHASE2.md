# PRD — Phase 2: Intelligent Nutrition Engine, Indian & Global Food DB, Custom Foods/Recipes, Analytics & Smart Substitutions

- **PRD ID:** `PRD-NUTRIAI-P2`
- **Version:** `1.0.0`
- **Status:** `APPROVED_GATE_A`
- **Parent Spec:** [PROJECT.md](../PROJECT.md) | **Governing Blueprint:** `nutriai_os_blueprint.md` (Section 4, Module 3 & Module 4 Core)
- **Prior Baseline:** [PRD_PHASE1.md](PRD_PHASE1.md) (Phase 1 Complete & Verified)
- **Target Codebases:** `backend/` (`NestJS 11`, `Prisma 6.19.3`, `PostgreSQL`) and `web-app/` (`Next.js 16`, `React 19`, `TanStack Query v5`, `Zustand v5`, `Zod v4`)

---

## 1. Phase 2 Goals, Governing Outcomes & Scope

### 1.1 Goals & Outcome Traceability
Phase 2 transforms NutriAI OS from basic manual calorie entry (`Quick Log Meal`) into a fast, culturally accurate, allergen-aware Nutrition Engine built around Indian household portions and global staples:
- **`OUT-01` (Build muscle):** Accurate protein tracking, protein consistency analytics, and high-protein allergen-safe food swaps.
- **`OUT-02` (Lose body fat):** Calorie/macro adherence tracking against `NutritionGoal` targets and lower-calorie macro-matched substitutions.
- **`OUT-03` (Improve body composition):** Fiber visibility, balanced macro split analytics, and portion-accurate Indian + global food logging.
- **`OUT-05` (Maintain long-term consistency):** Sub-15-second meal logging via search, household servings, favorites/recents, and reusable custom recipes with zero-shame UX.

### 1.2 Target Personas
| Persona ID | Role | Primary Phase 2 Goal |
|---|---|---|
| `PER-01` | General User (`USER`, `FREE`) | Search Indian & global foods, log using familiar household units (`katori`, `roti`, `idli`, `dosa`, `g`), reuse favorites/recents/custom recipes across 6 meal slots, track 7d/30d adherence, and swap foods safely around allergies/diet. |
| `PER-02` | Pro Subscriber (`USER`, `PRO`) | Identical Phase 2 core tracking baseline (`FREE` per `DEC-02`), establishing verified food/recipe/adherence history for Phase 5 AI Meal Planner & AI Coach. |

### 1.3 Scope Boundaries

#### In-Scope (Modules M3 + M4 Core)
1. **Global + Indian `FoodCatalogItem` Seeded Dataset:** Curated, verified Indian regional (`NORTH_INDIAN`, `SOUTH_INDIAN`, `PAN_INDIAN`) and `GLOBAL` foods normalized per `100g`/`100ml` with dietary & allergen metadata.
2. **Household Servings & Dynamic Scaling:** Portion presets (`katori`, `roti`, `idli`, `dosa`, `bowl`, `cup`, `tbsp`, `tsp`, `piece`, `g`, `ml`) with gram/ml conversion weights and fractional multipliers (`0.25x`–`20x`).
3. **Custom Foods:** User-created private catalog items scoped exclusively to the creator (`createdByUserId`).
4. **Favorites & Recents (`UserFoodPreference`):** 1-tap favorite toggling plus automatic recency and frequency tracking on logged catalog items.
5. **Custom Recipes (`CustomRecipe`):** Multi-ingredient user recipes with total servings, server-computed per-serving nutrition, and 1-tap logging into any meal slot.
6. **6 Canonical Meal Categories & Meal Deletion:** Standardized `BREAKFAST`, `LUNCH`, `EVENING_SNACK`, `DINNER`, `PRE_WORKOUT`, `POST_WORKOUT` slots plus `DELETE /api/v1/nutrition/meals/:mealId` (and item delete) with atomic `DailyNutrition` recalculation.
7. **Real 7-Day & 30-Day Nutrition Analytics:** Server-computed daily intake series, adherence %, protein consistency, macro splits, and honest `< 2 logged days` / unmeasured micronutrient states.
8. **Allergen-Safe, Macro-Matched Food Substitutions (M4 Core):** Deterministic swap engine filtering out `UserProfile.allergies`, honoring `UserProfile.dietaryPreferences`, ranking `UserProfile.regionalCuisine` matches, and matching target calories/protein.

#### Out-of-Scope (Deferred to Phases 5–7)
- **Weekly AI Meal Planner & Budget/Prep Scheduler** (Phase 5 — M4 Advanced).
- **Automated Grocery Shopping List Generation** (Phase 5 — M4 Advanced).
- **Barcode Camera Scanning UI** (Phase 6 — M3 Enhancement; nullable `barcode` column reserved on `FoodCatalogItem`, no camera flow in Phase 2).
- **AI Meal Photo Recognition UI & Voice Food Logging** (Phase 6 — M3 Enhancements).
- **Admin Food Catalog CRUD Console** (Phase 7 — M15).

---

## 2. Ubiquitous Language, Baseline Grounding & Epistemic Rules

### 2.1 Grounding in Existing Phase 1 Codebase
- **Existing Nutrition Endpoints Preserved (`backend/src/nutrition/nutrition.controller.ts`):** `GET /api/v1/nutrition/daily`, `GET /api/v1/nutrition/meals`, `POST /api/v1/nutrition/meals` (`CREATE_MEAL`), `GET /api/v1/nutrition/water`, `POST /api/v1/nutrition/water` (`CREATE_WATER`) remain 100% backward-compatible for `web-app/` and `nutriai_os/`.
- **Additive Schema Evolution (`backend/prisma/schema.prisma`):**
  - Existing `Food` model (`id, mealId, name, calories, protein, carbs, fat, servingSize, servingUnit`) and `DailyNutrition` (`calories, protein, carbs, fat`) gain optional/defaulted fields (`fiber`, `sugar`, `sodium`, `catalogItemId`, `recipeId`, `DailyNutrition.fiber`) without breaking existing rows.
  - Existing `NutritionGoal` (`calories, protein, carbohydrates, fat, fiber, sugar, sodium, water`) already synced by `UsersService` continues as the authoritative target source.
  - Existing `UserProfile` fields (`dietaryPreferences`, `allergies`, `regionalCuisine`) serve as the authoritative filter inputs for Smart Substitutions and search prioritization.
- **BFF Proxy Allowlist (`web-app/src/lib/server/bff.ts`):** `ALLOWED_PROXY_PREFIXES` (`auth`, `users`, `nutrition`, `workouts`, `ai`) extended with `'foods'` (and recipes routed cleanly under `/api/v1/foods/recipes` or `/recipes`).

### 2.2 Epistemic Honesty Guardrails
1. **Reference Estimates vs. Lab Measurements:** Seeded catalog & household serving nutrition values (e.g., `1 katori dal ≈ 150g`) are standard reference estimates derived from IFCT/USDA-aligned tables and vary by home preparation; UI must label serving conversions transparently as reference portion estimates.
2. **Unmeasured Micronutrients (`null` vs. `0`):** Never fabricate `0` or default numbers for `sugar`, `sodium`, `iron`, `vitamin D`, or `fiber` when an entry (e.g., quick manual log) lacks micronutrient data. Store `null` on `Food` for untracked micronutrients and render `--` in the UI whenever logged foods lack coverage.
3. **Minimum Analytics Window (`>= 2` Logged Days):** Never extrapolate weekly/monthly averages, adherence trends, or deficiency alerts from `0` or `1` logged day; surface an explicit `"Log at least 2 days to unlock 7d/30d trends"` state.

---

## 3. Functional Requirements (`FR-P2-001` – `FR-P2-008`)

### `FR-P2-001` — Global & Indian `FoodCatalogItem` Seeded Dataset & Multi-Filter Search
- **Capability:** Provide a persistent `FoodCatalogItem` table seeded idempotently with curated foods covering `NORTH_INDIAN`, `SOUTH_INDIAN`, `PAN_INDIAN`, and `GLOBAL` cuisines (dal, rajma, chole, paneer dishes, roti/chapati, paratha, idli, dosa, sambar, poha, upma, khichdi, curd/dahi, chicken breast, eggs, soya chunks, whey protein, oats, rice, banana, nuts, oils, etc.).
- **Data Contract:** Each `FoodCatalogItem` stores `id`, `name`, `regionalName?`, `cuisine` (`PAN_INDIAN | NORTH_INDIAN | SOUTH_INDIAN | GLOBAL`), `category`, `dietaryTags` (`String[]`), `allergens` (`String[]` aligned with `ALLERGY_OPTIONS`: `DAIRY`, `PEANUTS`, `TREE_NUTS`, `GLUTEN`, `SOY`, `EGGS`, `SHELLFISH`, `FISH`), `isVerified` (`Boolean`), `createdByUserId` (`Uuid?`), `caloriesPer100g`, `proteinPer100g`, `carbsPer100g`, `fatPer100g`, `fiberPer100g?`, `sugarPer100g?`, `sodiumMgPer100g?`, and `commonServings` (`Json` array of `{ label: string, unit: string, grams: number, isDefault?: boolean }`).
- **Search Endpoint (`GET /api/v1/foods/search`):** Supports query `q` (`0..80` chars, case-insensitive match on `name` and `regionalName`), optional filters `cuisine`, `dietaryTag`, `excludeAllergens`, `tab`/`scope`, `limit` (`1..50`, default `20`), and `offset` (`>= 0`, default `0`). Never returns another user's private custom foods.

### `FR-P2-002` — Household Servings, Macro Scaling, Additive Food Logging & Meal Deletion
- **Capability:** Log foods by household unit (`katori`, `roti`, `idli`, `dosa`, `bowl`, `cup`, `tbsp`, `tsp`, `piece`, `g`, `ml`) with deterministic scaling: `factor = (servingGrams * quantity) / 100`.
- **Logging Contract (`POST /api/v1/nutrition/meals`):** Enforce `mealType` across the 6 canonical slots (`BREAKFAST | LUNCH | EVENING_SNACK | DINNER | PRE_WORKOUT | POST_WORKOUT`); accept manual entries + optional `catalogItemId`/`recipeId`/`fiber`/`sugar`/`sodium`; update `Meal`, `Food[]`, `UserFoodPreference`, and `DailyNutrition` inside `prisma.$transaction`.
- **Meal Deletion (`DELETE /api/v1/nutrition/meals/:mealId`):** Verify `meal.userId === currentUserId` (`404` otherwise), delete `Meal`, and recompute `DailyNutrition` inside a single `prisma.$transaction`.

### `FR-P2-003` — Custom Foods (User-Scoped Catalog Creation)
- Create, list, and delete private custom foods (`createdByUserId = currentUserId`, `isVerified = false`). System foods (`createdByUserId === null`) are read-only for `USER` role.

### `FR-P2-004` — Favorites & Recents (`UserFoodPreference`)
- Idempotent favorite toggle, favorites list, recents list ordered by `lastUsedAt DESC`, and automatic `useCount` increment on logged catalog foods.

### `FR-P2-005` — Custom Recipes (`CustomRecipe`) & One-Tap Meal Logging
- Assemble multi-ingredient recipes with `servings > 0` (`0.25..100`), server-computed per-serving macros/fiber (`null`-preserving when ingredients lack fiber), and 1-tap logging into any meal slot.

### `FR-P2-006` — 6 Meal Categories, Remaining Targets & Mobile `/nutrition` Workspace
- Daily remaining calorie/macro/fiber counters, hydration quick-add, tabbed food search & logger (`Search`, `Indian`, `Favorites`, `Recents`, `Custom`, `Recipes`, `Quick Log`), 6-slot meal timeline, honest `--` micronutrient card.

### `FR-P2-007` — Real 7-Day & 30-Day Nutrition Analytics
- `GET /api/v1/nutrition/analytics?range=7d|30d` aggregates PostgreSQL `DailyNutrition`, `Meal`, `WaterLog`, and `NutritionGoal` rows with explicit `insufficientData` / `dataSufficiency` check when `< 2` days have logged meals.

### `FR-P2-008` — Allergen-Safe, Macro-Matched Smart Food Substitutions (M4 Core)
- Deterministic substitution engine excluding `UserProfile.allergies` and honoring `UserProfile.dietaryPreferences`, scaling gram portions to match calories/protein and surfacing an explicit `allergenWarning` whenever allergy profile or metadata is incomplete.

---

## 4. Non-Functional Requirements (`NFR-P2-001` – `NFR-P2-004`)

- **`NFR-P2-001`:** P95 `< 200ms` food search & analytics; zero horizontal overflow on `360px`–`430px` mobile; `>= 44x44px` controls; `tabular-nums`; Dark & Light contrast `>= 4.5:1`.
- **`NFR-P2-002`:** `x-idempotency-key` support on mutating POSTs; optimistic TanStack Query mutations with deterministic rollback.
- **`NFR-P2-003`:** Strict `JwtAuthGuard` + ownership scoping + `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true })`; 100% backward compatibility with Phase 1 contracts.
- **`NFR-P2-004`:** Null-preserving micronutrients (`--` in UI) and `< 2` logged-day analytics gating.

---

## 5. Deterministic Acceptance Criteria (`AC-P2-001` – `AC-P2-008`)

- **`AC-P2-001`:** Indian & Global food search with regional/dietary filters and multi-unit household portion scaling.
- **`AC-P2-002`:** Idempotent meal logging across all 6 meal slots and atomic meal deletion recalculating `DailyNutrition`.
- **`AC-P2-003`:** Private custom food CRUD with `createdByUserId` isolation and read-only system catalog enforcement.
- **`AC-P2-004`:** Favorites toggle and automatic Recents ordering via `UserFoodPreference`.
- **`AC-P2-005`:** Custom Recipe per-serving macro calculation (`servings > 0`) and 1-tap logging.
- **`AC-P2-006`:** Mobile `360px` `/nutrition` hub with 6 meal slots, remaining macro bars, and `--` unmeasured micronutrients.
- **`AC-P2-007`:** Honest 7d/30d analytics with `< 2` logged days insufficient-data state and accurate adherence % for `>= 2` days.
- **`AC-P2-008`:** Allergen-safe, dietary-compliant macro-matched swap recommendations + 1-tap meal replacement.
