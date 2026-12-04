# NutriAI OS — Phase 5 System Architecture Specification (Modules 2, 4 Advanced, 6, 9, and 13)

**Document ID:** `ARCH-NUTRIAI-PHASE5-001`  
**Status:** Approved for Gate A / B Implementation  
**Topology:** Modular Monolith (NestJS 11 + Next.js 16.4.6 BFF PWA + PostgreSQL via Prisma 6.19.3)  
**Scope:** Module 2 (Adaptive Transformation Engine), Module 4 Advanced (Weekly AI Meal Planner & Consolidated Grocery List), Module 6 (AI Workout Assistant), Module 9 (AI Personal Coach `/coach` Multi-Turn Chat & Context Aggregation), and Module 13 (Weekly Coaching Report & Pure-TS Binary PDF-1.4 Export)  
**Compatibility:** Strictly additive over Phases 0–4 (`docs/ARCHITECTURE_PHASE1.md` .. `docs/ARCHITECTURE_PHASE4.md`). Zero breaking changes to existing database tables, columns, or `/api/v1/*` contracts across `backend/`, `web-app/`, and `nutriai_os/`.

---

## 1. Executive Summary & Architectural Governance

Phase 5 introduces the **AI Transformation Brain & Coach** across five integrated capabilities inside the existing NestJS modular monolith and Next.js BFF PWA:

1. **Adaptive Transformation Engine (`TransformationModule`):** Evaluates longitudinal weight trends, nutritional adherence, workout consistency, and recovery readiness to classify transformation status (`ON_TRACK`, `PLATEAU`, `TOO_FAST_LOSS`, `TOO_FAST_GAIN`, `INSUFFICIENT_DATA`) and propose bounded calorie/macro adjustments requiring explicit user confirmation before mutating `TransformationGoal` or `NutritionGoal`.
2. **Weekly AI Meal Planner & Consolidated Grocery List (`MealPlansModule`):** Generates up to 7-day structured meal plans aligned with `UserProfile` (`allergies`, `dietaryPreferences`, `regionalCuisine`), `FoodCatalogItem` staples, and `NutritionGoal` targets, supports 1-click slot substitution, and consolidates ingredients into a categorized, checkable `GroceryListItem` list.
3. **AI Workout Assistant (`AiModule` `/workout/assist`):** Provides in-session exercise swaps, fatigue/recovery modifications, form cues, and progression guidance grounded in `WorkoutPlan`, `ExerciseCatalogItem`, `SleepRecoveryLog`, and `PersonalRecord` history while preserving existing `POST /api/v1/ai/workout/coach`.
4. **AI Personal Coach (`AiModule` `/coach/threads/*`):** Persistent multi-turn coaching threads (`CoachThread`, `CoachMessage`) backed by bounded server-side context aggregation across nutrition, workouts, weight trends, habits, and recovery, with prompt-injection isolation (`UNTRUSTED_USER_DATA_JSON`), `contextCitations`, and non-clinical safety boundaries.
5. **Weekly Coaching Report & Sanitized PDF Export (`ReportsModule`):** Aggregates real 7-day execution metrics into `WeeklyReport` snapshots enriched with AI or deterministic coaching narratives, rendered on demand to pure TypeScript binary `%PDF-1.4` buffers without Chromium runtime dependencies.

### 1.1 Cross-Cutting Quality & Security Invariants
- **Zero-Trust Ownership (BOLA/IDOR Prevention):** Every Phase 5 controller enforces class-level `@UseGuards(JwtAuthGuard, UserThrottlerGuard)`, derives `userId` exclusively from `@CurrentUser('id')`, applies `ParseUUIDPipe` to all UUID path parameters, and scopes queries by `userId` (or parent ownership).
- **Deterministic Guardrails Over AI Outputs:** Raw LLM JSON is treated as untrusted advisory input. All numeric targets, calorie floors (`1200`/`1350`/`1500` & BMR floor), macro splits, set/rep/rest bounds, 0-allergen exclusions, and `< 2` log sufficiency checks are enforced deterministically in TypeScript domain services before persistence or client return.
- **Non-Clinical Medical Boundaries:** AI Coach, Workout Assistant, Transformation Engine, and Weekly Reports never emit medical diagnoses, disease treatments, or injury clearance (`isClinicalDiagnostic: false`).
- **BFF Allowlist & Cache Privacy:** All Phase 5 API prefixes (`transformation`, `meal-plans`, `reports`, `ai`) pass through the `HttpOnly` cookie BFF with CSRF origin validation, `Cache-Control: no-store, private`, `Pragma: no-cache`, and binary-safe `arrayBuffer()` passthrough for `application/pdf`.

---

## 2. Architecture Decision Records (`ADR-016` .. `ADR-019`)

### ADR-016: Deterministic Safety Bounds Over Raw LLM Numeric Outputs
- **Status:** `accepted`
- **Decision:** Treat every structured JSON payload returned by `LlmProvider` as an **untrusted proposal**. Run deterministic post-LLM domain validators before returning or persisting data:
  - **Transformation & Meal Targets:** Enforce `MetabolicCalculator.getSafetyFloorKcal` (`MALE >= 1500 kcal`, `FEMALE >= 1200 kcal`, `OTHER/PREFER_NOT_TO_SAY >= 1350 kcal`), minimum protein (`>= 1.6 g/kg` reference weight when feasible within calories, always `>= 0.8 g/kg`), fat (`>= 0.5 g/kg` / `>= 22%` kcal), carbs (`>= 50 g`), and max single evaluation step delta (`[-250, +250] kcal/day`).
  - **Meal Plan Allergen & Macro Gate:** Deterministically check every generated food/ingredient (including compound plant foods like `Peanut Butter`, `Soy Milk`, `Almond Milk`, dairy derivatives like `Paneer`/`Ghee`/`Whey`, gluten items like `Roti`/`Wheat`) against `UserProfile.allergies` and `UserProfile.dietaryPreferences`, dropping/replacing invalid items with verified safe `FoodCatalogItem` staples or failing closed (`422`) if impossible.
  - **Workout Assist Bounds:** Clamp `recommendedSets` (`1..12`), `restSeconds` (`30..600`), `targetRpe` (`5.0..9.5`), and block/substitute movement patterns marked `STOP` in active `SleepRecoveryLog`.
  - **Epistemic Honesty:** If `< 2` `WeightLog` entries exist in the evaluation window (or `< 7` days baseline maturation), deterministically return `TransformationStatus.INSUFFICIENT_DATA` (`recommendedCalorieDelta = 0`) without fabricating velocity.

### ADR-017: Dual Mock/Gemini Structured JSON Generation & Daily Quota Accounting
- **Status:** `accepted`
- **Decision:** Preserve `LLM_PROVIDER` DI (`MockLlmProvider` vs `GeminiProvider`), extend `GenerateStructuredTextOptions` with optional `taskType` routing (`WORKOUT_COACH | MEAL_PLAN | WORKOUT_ASSIST | COACH_CHAT | WEEKLY_SUMMARY | TRANSFORMATION_RATIONALE | FOUNDATION_TEST`), return `modelName` + deterministic `estimatedCostUsd` in `LlmResponse<T>`, persist both on `AiUsageLog`, and enforce pre-call per-user daily quotas via `UserThrottlerGuard` (keyed by `userId`) + `AiService.assertDailyQuota(userId)` (`FREE`: 30 requests/day & 50,000 tokens; `PRO`: 250 requests/day & 500,000 tokens -> `429 AI_DAILY_QUOTA_EXCEEDED`).

### ADR-018: Pure-TypeScript Binary PDF-1.4 Renderer Without Chromium Runtime Bloat
- **Status:** `accepted`
- **Decision:** Implement `PdfRendererService` (`backend/src/reports/pdf-renderer.service.ts`) in pure TypeScript with zero browser/native dependencies, emitting valid `%PDF-1.4` buffers using Type1 `Helvetica` / `Helvetica-Bold`, automatic multi-page wrapping, exact 10-digit `xref` byte offsets, control-character stripping, ASCII/Latin-1 safe transliteration, and PDF literal escaping (`\`, `(`, `)`). Stream with `Content-Type: application/pdf`, `Content-Disposition: attachment; filename="nutriai-weekly-report-YYYY-MM-DD.pdf"`, `Cache-Control: no-store, private`, `X-Content-Type-Options: nosniff`, and `Content-Security-Policy: default-src 'none'`.

### ADR-019: Explicit User Confirmation Before Mutating `TransformationGoal` / `NutritionGoal` (`Human Authority`)
- **Status:** `accepted`
- **Decision:** Separate evaluation from mutation:
  - `POST /api/v1/transformation/evaluate` persists an unapplied `TransformationAssessment` (`appliedAt: null`).
  - `POST /api/v1/transformation/apply-adjustment` requires `confirmAdjustment: true` (`@Equals(true)`), owned `assessmentId`, and `x-idempotency-key`, atomically updating `TransformationGoal` + `NutritionGoal` inside `prisma.$transaction`.
  - `POST /api/v1/transformation/dismiss` allows dismissing a pending assessment cleanly (`dismissedAt`).

---

## 3. Additive Prisma Schema Extensions (`backend/prisma/schema.prisma`)

All Phase 5 additions are **100% additive**:
- **New Enums:**
  - `TransformationStatus`: `ON_TRACK`, `PLATEAU`, `TOO_FAST_LOSS`, `TOO_FAST_GAIN`, `INSUFFICIENT_DATA`
  - `CoachMessageRole`: `USER`, `ASSISTANT`
  - `GroceryCategory`: `PRODUCE`, `PROTEIN`, `DAIRY_ALT`, `GRAINS_PULSES`, `SPICES_OILS`, `OTHER`
- **Existing Model Extensions:**
  - `User`: relations `transformationAssessments TransformationAssessment[]`, `mealPlans MealPlan[]`, `coachThreads CoachThread[]`, `weeklyReports WeeklyReport[]`.
  - `AiUsageLog`: `estimatedCostUsd Float @default(0)`, `modelName String?`, `@@index([userId, createdAt])`.
- **New Models:** `TransformationAssessment` (with `factsUsed Json`, `estimates Json`, `dismissedAt DateTime?`, `appliedAt DateTime?`, `appliedGoalId String? @db.Uuid`), `MealPlan`, `MealPlanDay`, `MealPlanSlot`, `GroceryListItem`, `CoachThread`, `CoachMessage`, `WeeklyReport` (`@@unique([userId, weekStartDate])`).

---

## 4. Backend NestJS Modules & API Contracts (`backend/src/`)

Registered in `AppModule`: `TransformationModule`, `MealPlansModule`, `ReportsModule`, and upgraded `AiModule`. Every controller applies `@UseGuards(JwtAuthGuard, UserThrottlerGuard)`.

### 4.1 `TransformationModule` (`/api/v1/transformation`)
- `GET /api/v1/transformation/summary` — Active `TransformationGoal`, `NutritionGoal`, latest `TransformationAssessment`, 14-day weigh-in count, `hasSufficientData`, and pending adjustment indicator.
- `POST /api/v1/transformation/evaluate` (`x-idempotency-key?`) — Runs `TransformationEvaluator` across `WeightLog`, `DailyNutrition`, `WorkoutSession`, `DailyActivityLog`, and `SleepRecoveryLog`; attaches AI or deterministic rationale; persists unapplied `TransformationAssessment`.
- `POST /api/v1/transformation/apply-adjustment` (`x-idempotency-key?`; Body `{ assessmentId, confirmAdjustment: true }`) — Requires explicit confirmation, re-verifies calorie/macro floors, atomically syncs `TransformationGoal` + `NutritionGoal` (`409` if already applied/dismissed).
- `POST /api/v1/transformation/dismiss` (Body `{ assessmentId }`) — Marks unapplied assessment dismissed (`dismissedAt = now()`).
- `GET /api/v1/transformation/timeline` — Lists chronological assessments (`limit` `1..50`).

### 4.2 `MealPlansModule` (`/api/v1/meal-plans`)
- `POST /api/v1/meal-plans/generate` (`x-idempotency-key?`) — Generates 1–7 day allergen-safe, dietary-compliant, cuisine- & budget-aware `MealPlan` + consolidated `GroceryListItem[]` in `prisma.$transaction`.
- `GET /api/v1/meal-plans/current` — Active `MealPlan` with ordered days, slots, and grocery summary (`totalItems`, `checkedItems`).
- `POST /api/v1/meal-plans/slots/:slotId/substitute` (`ParseUUIDPipe`, `x-idempotency-key?`) — Replaces 1 slot (`±15%` kcal match, 0 allergen leakage), updates day macro totals, and reconciles grocery items.
- `GET /api/v1/meal-plans/:id/groceries` (`ParseUUIDPipe`) — Categorized `GroceryListItem[]`.
- `PATCH /api/v1/meal-plans/:id/groceries/:itemId` (`ParseUUIDPipe`) — Owner-scoped checkbox toggle (`{ isChecked }`).

### 4.3 `ReportsModule` (`/api/v1/reports`)
- `GET /api/v1/reports/weekly` — Lists `WeeklyReport[]` ordered `weekStartDate DESC`.
- `POST /api/v1/reports/weekly/generate` (`x-idempotency-key?`; Body `{ weekStartDate? }`) — Aggregates 7-day execution metrics (`factsUsed` vs `estimates`), generates narrative (`WEEKLY_SUMMARY` with deterministic fallback), upserts `WeeklyReport`.
- `GET /api/v1/reports/weekly/:id/pdf` (`ParseUUIDPipe`) — Streams escaped pure-TS `%PDF-1.4` bytes with `Content-Type: application/pdf`, `Content-Disposition: attachment`, `Cache-Control: no-store, private`, `Pragma: no-cache`, `X-Content-Type-Options: nosniff`, `Content-Security-Policy: default-src 'none'`.

### 4.4 Upgraded `AiModule` (`/api/v1/ai`)
- **Preserved 100%:** `POST workout/coach`, `POST nutrition/analyze-meal`, `POST test-generation` (remediated to wrap `dto.prompt` inside `UNTRUSTED_USER_DATA_JSON`), `GET status`, `GET usage` (enriched with `totalEstimatedCostUsd` & daily quota remaining).
- **Added:**
  - `GET /api/v1/ai/coach/threads`
  - `POST /api/v1/ai/coach/threads` (`x-idempotency-key?`)
  - `GET /api/v1/ai/coach/threads/:threadId` (`ParseUUIDPipe`)
  - `POST /api/v1/ai/coach/threads/:threadId/messages` (`ParseUUIDPipe`, `x-idempotency-key?`)
  - `DELETE /api/v1/ai/coach/threads/:threadId` (`ParseUUIDPipe`)
  - `POST /api/v1/ai/workout/assist` (`SWAP_EXERCISE | ADJUST_FATIGUE | FORM_CUE | PROGRESSION`)

---

## 5. Next.js BFF & Web PWA Updates (`web-app/`)

- **`web-app/src/lib/server/bff.ts`:** Add `'transformation'`, `'meal-plans'`, `'reports'` alongside `'ai'` in `ALLOWED_PROXY_PREFIXES`.
- **`web-app/src/app/api/v1/[...path]/route.ts`:** Add `'transformation'`, `'meal-plans'`, `'reports'`, and `'ai'` to `SENSITIVE_CACHE_PREFIXES` (`Cache-Control: no-store, private`, `Pragma: no-cache`). Existing `arrayBuffer()` + security header passthrough handles binary PDF streaming safely.
- **PWA UI Components:**
  - `/coach`: Multi-turn thread list + chat with quick-action chips + `contextCitations` + Transformation Evaluation & Human-Authority Apply card + preserved Live AI Workout Coach.
  - `/nutrition`: Add `Meal Plan & Groceries` tab (`MealPlannerPanel.tsx`).
  - `/workout`: Add `AI Workout Assistant` drawer/panel (`WorkoutAssistDrawer.tsx`).
  - `/progress`: Add `Weekly Reports & PDF` panel (`WeeklyReportsPanel.tsx`).
  - `/` Home Dashboard: Replace static AI Coach empty card with live `TransformationStatusCard.tsx`.
