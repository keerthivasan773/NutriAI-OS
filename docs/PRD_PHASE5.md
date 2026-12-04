# PRD — Phase 5: AI Transformation Brain, Weekly AI Meal Planner & Grocery List, AI Workout Assistant, Context-Grounded Personal Coach & Weekly PDF Reports

- **PRD ID:** `PRD-NUTRIAI-P5`
- **Version:** `1.0.0`
- **Status:** `APPROVED_GATE_A`
- **Parent Spec:** [PROJECT.md](../PROJECT.md) | **Modules Covered:** `M2` (Full Central Transformation Engine), `M4` Advanced (Weekly AI Meal Planner & Consolidated Grocery List), `M6` (AI Workout Assistant), `M9` (AI Personal Fitness Coach), `M13` (Weekly Coaching Reports & PDF Export), plus `M10` Home Dashboard (`/`) Live AI/Engine Hydration
- **Prior Baselines:** [PRD_PHASE1.md](PRD_PHASE1.md), [PRD_PHASE2.md](PRD_PHASE2.md), [PRD_PHASE3.md](PRD_PHASE3.md), [PRD_PHASE4.md](PRD_PHASE4.md) (Phases 1–4 Complete & Verified)
- **Target Codebases:** `backend/` (`NestJS 11`, `Prisma 6.19.3`, `PostgreSQL`) and `web-app/` (`Next.js 16`, `React 19`, `TanStack Query v5`, `Zustand v5`, `Zod v4`)

---

## 1. Phase 5 Goals, Governing Outcomes, Personas & Scope

### 1.1 Goals & Outcome Traceability
Phase 5 connects all verified physiological, nutritional, training, activity, habit, and recovery logs from Phases 1–4 into an adaptive, epistemically honest **AI Transformation Brain & Coaching Suite**:
- **`OUT-01` (Build muscle):** Adaptive lean-gain/surplus calibration capped at safe increments, protein consistency auditing, equipment- & recovery-aware workout adjustments, and weekly strength/volume/PR syntheses.
- **`OUT-02` (Lose body fat):** Rolling 7-day weight trend vs. target pace evaluation, bounded plateau adjustments respecting strict caloric floors, allergen-safe 7-day meal planning within daily calorie/budget constraints, and weekly adherence reporting.
- **`OUT-03` (Improve body composition):** Recomp and lean-mass preservation evaluation combining weight trend, waist/body measurements, readiness, and macro-matched weekly nutrition plans.
- **`OUT-04` (Improve strength and fitness):** Natural-language workout adaptations grounded in `WorkoutPlan`, `ExerciseCatalogItem`, and `SleepRecoveryLog` caution flags, plus weekly volume/PR/cardio/step summaries.
- **`OUT-05` (Maintain long-term consistency):** Persistent multi-turn AI Personal Coach (`/coach`) citing the user's real logged records, one-tap quick-action chips, consolidated checkable grocery lists, downloadable weekly PDF reviews, and a live Dashboard (`/`) Transformation Engine card with strictly non-shaming UX.

### 1.2 Target Personas & Freemium Differentiation (`DEC-02`)
| Persona ID | Role | Primary Phase 5 Goal |
|---|---|---|
| `PER-01` | General User (`USER`, `FREE`) | View deterministic Transformation Engine status (`ON_TRACK`, `PLATEAU`, `TOO_FAST_LOSS`, `TOO_FAST_GAIN`, `INSUFFICIENT_DATA`) and `factsUsed` vs. `estimates`, approve/dismiss deterministic target updates, use bounded free-tier AI quotas (`AiUsageLog`: 30 req/day), and generate weekly reports + PDFs without silent failures or dark patterns. |
| `PER-02` | Pro Subscriber (`USER`, `PRO`) | Unlock high-capacity daily AI quotas (`250` req/day) across Weekly AI Meal Planner + Single-Slot Substitution, AI Workout Assistant, multi-turn `/coach` threads, and AI-enhanced Weekly Coaching Reports + PDF export. |
| `PER-03` | Platform Admin (`ADMIN`) | Same user-facing flows plus usage telemetry visibility via `AiUsageLog` (Admin Console UI deferred to Phase 7). |

### 1.3 Scope Boundaries

#### In-Scope (Phase 5)
1. **Module 2 — Central Transformation Engine:** Longitudinal evaluation (`WeightLog` rolling trend, `DailyNutrition` adherence, `WorkoutSession` frequency, `DailyActivityLog` steps, `SleepRecoveryLog` readiness), deterministic status emission, `< 7` days / `< 2` weigh-ins honest insufficient-data guardrails, bounded calorie adjustments (`<= ±250 kcal/step`, enforcing sex/age calorie floors), `factsUsed` vs. `estimates` separation, and explicit **Human Authority** approval before updating `TransformationGoal` / `NutritionGoal`.
2. **Module 4 Advanced — Weekly AI Meal Planner & Consolidated Grocery List:** 7-day structured meal plan respecting `UserProfile.dietaryPreferences`, strict 0-allergen exclusion (`UserProfile.allergies`), `UserProfile.regionalCuisine` (`SOUTH_INDIAN`, `NORTH_INDIAN`, `PAN_INDIAN`, `GLOBAL`), `maxCookingMinutes`, and optional `dailyBudget`; single-slot meal substitution; consolidated checkable `GroceryListItem` list grouped by category.
3. **Module 6 — AI Workout Assistant:** Natural-language workout adjustments (`"45 min dumbbell-only today"`, `"low-energy recovery swap"`) grounded in `WorkoutPlan`, `ExerciseCatalogItem`, and active `SleepRecoveryLog` caution flags. Strictly non-clinical.
4. **Module 9 — Context-Grounded AI Personal Coach (`/coach`):** Multi-turn persistent `CoachThread` and `CoachMessage` history with `contextSnapshot` citations showing exactly which logged records were used, quick-action chips (`"What should I eat for dinner?"`, `"Adjust today's workout"`, `"Why did my weight plateau?"`), tone alignment (`UserProfile.aiCoachTone`), and 100% backward compatibility with existing `POST /api/v1/ai/workout/coach`.
5. **Module 13 — Weekly Coaching Report & Sanitized PDF Export (`/progress`):** Structured `WeeklyReport` summarizing nutrition adherence, weight trend delta, training volume & PRs, steps/habits/readiness, and next-week guidance, plus sanitized binary PDF download.
6. **Module 10 — Home Dashboard (`/`) Hydration:** Replace the static `"AI Coach Action"` empty card in `web-app/src/app/page.tsx` with a live Transformation Engine Status & AI Coach Nudge card.

#### Explicit Out-of-Scope (Deferred to Phases 6–7)
- **Multimodal Meal Photo Recognition UI** (`POST /api/v1/ai/nutrition/analyze-meal` camera review flow), **Voice Food Logging / Voice Coach**, **Barcode Camera Scanner**, **Web Push VAPID Reminders**, and **Wearable OAuth Sync** -> Phase 6.
- **Admin Console (`M15`)** (`AiUsageLog` cost dashboard, catalog CRUD) and full cross-device **Playwright Release Suite** -> Phase 7.
- **Clinical/Medical Features:** Medical diagnosis, clinical rehabilitation/prescriptions, eating-disorder encouragement, or overriding safety calorie floors.

---

## 2. Ubiquitous Language, Epistemic Rules & Safety Guardrails

1. **Facts vs. Estimates Separation (Mandatory):**
   - Every Transformation Engine evaluation, AI Coach reply, and Weekly Report payload MUST structurally separate `factsUsed` (verifiable logged PostgreSQL dates/averages/counts) from `estimates` (estimated TDEE drift, projected milestone shifts, estimated workout/activity burn, estimated daily budget cost).
2. **Calorie Floors & Bounded Step Adjustments (`MetabolicCalculator` Parity):**
   - Safety calorie floors match `MetabolicCalculator.getSafetyFloorKcal(sex, age)`: `MALE >= 1500 kcal`, `FEMALE >= 1200 kcal`, `OTHER/PREFER_NOT_TO_SAY/null/age<18 >= 1350 kcal`, and never below `bmrKcal` when deficit floor applies.
   - Single-step adaptive calorie adjustment is strictly bounded to **`[-250, +250] kcal/day`** and clamped so `proposedTargetCalories >= safetyFloorKcal` (`safetyFloorApplied: true` when clamped).
3. **Human Authority Approval (No Silent Target Mutation):**
   - `POST /api/v1/transformation/evaluate` creates a `TransformationAssessment` (`appliedAt: null`) without altering `TransformationGoal` or `NutritionGoal`. Target updates execute only upon explicit `POST /api/v1/transformation/apply-adjustment` with `confirmAdjustment: true`.
4. **Honest Insufficient-Data Guardrails (`< 7` Days / `< 2` Weigh-Ins):**
   - When `< 2` `WeightLog` entries exist in the evaluation window (or `< 7` days / `< 3` nutrition days when active baseline tracking hasn't matured), emit `status: "INSUFFICIENT_DATA"`, `recommendedCalorieDelta: 0`, and zero fabricated weight velocity or calorie-delta claims.
5. **Zero-Allergen Exclusion Invariant:**
   - Meal plans and single-slot swaps MUST guarantee **0% allergen inclusion** against `UserProfile.allergies` (including compound foods such as `Peanut Butter`, `Almond Milk`, `Soy Milk`, `Paneer`/`Whey`, `Roti`/`Wheat`) via deterministic post-LLM verification before persistence or display.
6. **Strictly Non-Clinical AI Boundary:**
   - AI Workout Assistant, AI Personal Coach, and Weekly Reports carry `isClinicalDiagnostic: false`, respect `SleepRecoveryLog` `STOP`/`MODIFY` movement guidance and `requiresMedicalAttention: true`, refuse medical diagnosis, and treat user prompt text strictly as untrusted data.
7. **Canonical Metric Storage & Unit Display Separation:**
   - Canonical `kg`, `cm`, `km`, `g`, `ml` storage in PostgreSQL; UI converts per `UserProfile.weightUnit` (`KG | LB`) and `UserProfile.lengthUnit` (`CM | IN`).

---

## 3. Functional Requirements (`FR-P5-001` – `FR-P5-012`)

### 3.1 Module 2: Central Transformation Engine (`FR-P5-001` – `FR-P5-003`)
- **`FR-P5-001` — Longitudinal Progress Evaluation (`GET /api/v1/transformation/summary` & `GET /api/v1/transformation/timeline`):** Evaluates `WeightLog` rolling rate vs. `TransformationGoal.targetRateKgPerWeek`, `DailyNutrition` adherence, `WorkoutSession` completion, `DailyActivityLog` steps, and `SleepRecoveryLog` readiness. Emits `ON_TRACK`, `PLATEAU`, `TOO_FAST_LOSS`, `TOO_FAST_GAIN`, or `INSUFFICIENT_DATA`. Users without an active goal receive an honest no-goal summary with CTA to `/onboarding`.
- **`FR-P5-002` — Bounded Adaptive Calorie & Macro Recommendation (`POST /api/v1/transformation/evaluate`):** Computes & persists a `TransformationAssessment` with `recommendedCalorieDelta` clamped in `[-250, +250] kcal/day`, enforces `safetyFloorKcal`, computes protein/fat/carb split, recovers safely when readiness `< 45` or acute pain is flagged, and separates `factsUsed` vs. `estimates`.
- **`FR-P5-003` — Explicit Human Authority Approval & Goal Sync (`POST /api/v1/transformation/apply-adjustment` & `POST /api/v1/transformation/dismiss`):** Requires owner verification (`404`), `confirmAdjustment: true`, and `x-idempotency-key`; atomically updates active `TransformationGoal` and `NutritionGoal` inside `prisma.$transaction`, rejecting double-application (`409 Conflict`).

### 3.2 Module 4 Advanced: Weekly AI Meal Planner & Consolidated Grocery List (`FR-P5-004` – `FR-P5-006`)
- **`FR-P5-004` — 7-Day Allergen-Safe Meal Planner (`POST /api/v1/meal-plans/generate`, `GET /api/v1/meal-plans/current`):** Generates and persists up to a 7-day `MealPlan` aligned to `NutritionGoal` macros, `UserProfile.dietaryPreferences`, `UserProfile.allergies` (0-allergen deterministic post-filter), `regionalCuisine`, `maxCookingMinutes`, and optional `dailyBudget` (`isCostEstimate: true`).
- **`FR-P5-005` — Single-Slot Meal Substitution (`POST /api/v1/meal-plans/slots/:slotId/substitute`):** Replaces one `MealPlanSlot` while preserving allergies, dietary tags, and `±15%` slot calorie balance, recalculating daily totals and refreshing consolidated groceries atomically.
- **`FR-P5-006` — Consolidated Checkable Grocery List (`GET /api/v1/meal-plans/:id/groceries`, `PATCH /api/v1/meal-plans/:id/groceries/:itemId`):** Consolidates ingredients across days into `GroceryCategory` groups with summed quantities and owner-scoped checkbox toggles.

### 3.3 Module 6: AI Workout Assistant (`FR-P5-007`)
- **`FR-P5-007` — Context-Grounded Workout Assistant (`POST /api/v1/ai/workout/assist`):** Handles modes (`SWAP_EXERCISE`, `ADJUST_FATIGUE`, `FORM_CUE`, `PROGRESSION`) grounded in active `WorkoutPlan`, `ExerciseCatalogItem`, `PersonalRecord`s, and `SleepRecoveryLog`. Blocks/swaps exercises colliding with `STOP`/`MODIFY` movement patterns and enforces `isClinicalDiagnostic: false` + medical referral disclaimer when acute pain is active.

### 3.4 Module 9: Context-Grounded AI Personal Coach (`FR-P5-008` – `FR-P5-009`)
- **`FR-P5-008` — Persistent Multi-Turn AI Coach Threads (`/coach`, `GET/POST /api/v1/ai/coach/threads`, `GET /api/v1/ai/coach/threads/:threadId`, `POST /api/v1/ai/coach/threads/:threadId/messages`, `DELETE /api/v1/ai/coach/threads/:threadId`):** Aggregates server-side nutrition, workout, weight, habit, and recovery context into `contextSnapshot` citations (`contextCitations`), honors `aiCoachTone`, supports quick-action chips (`"What should I eat for dinner?"`, `"Adjust today's workout"`, `"Why did my weight plateau?"`), and enforces daily `AiUsageLog` quotas (`429`).
- **`FR-P5-009` — Legacy Compatibility (`POST /api/v1/ai/workout/coach`):** Preserves 100% schema/route compatibility for `WorkoutCoachRequestDto` -> `WorkoutRecommendationResponseDto` while appending active pain `safetyWarnings`.

### 3.5 Module 13: Weekly Coaching Report & Sanitized PDF Export (`FR-P5-010` – `FR-P5-011`)
- **`FR-P5-010` — Structured Weekly Coaching Report (`GET /api/v1/reports/weekly`, `POST /api/v1/reports/weekly/generate`):** Aggregates 7-day nutrition adherence, weight delta (`INSUFFICIENT_DATA` if `< 2` weigh-ins), completed workouts/volume/PRs, steps/habits/readiness, and next-week guidance into `WeeklyReport`.
- **`FR-P5-011` — Sanitized Binary PDF Export (`GET /api/v1/reports/weekly/:id/pdf`):** Streams owner-verified pure-TS `%PDF-1.4` bytes with control-char stripping & PDF literal escaping, `Content-Type: application/pdf`, `Cache-Control: no-store, private`, `X-Content-Type-Options: nosniff`, and `Content-Security-Policy: default-src 'none'`.

### 3.6 Module 10: Home Dashboard (`/`) & PWA Hydration (`FR-P5-012`)
- **`FR-P5-012` — Live Dashboard Card & Integrated Navigation:** Replaces the static `"AI Coach Action"` card on `/` with live `TransformationStatus`, 14d vs. target summary, pending adjustment CTA, and links to `/coach` & `/progress`. Adds `'Weekly Meal Plan & Groceries'` tab on `/nutrition`, `'AI Workout Assistant'` drawer on `/workout`, full multi-turn Coach workspace on `/coach`, and `'Weekly Reports & PDF'` section on `/progress`.

---

## 4. Non-Functional Requirements (`NFR-P5-001` – `NFR-P5-005`)

| ID | Category | Measurable Requirement |
|---|---|---|
| `NFR-P5-001` | **AI Provider Parity** | `MockLlmProvider` (`USE_MOCK_AI=true`, `NODE_ENV=test`, or no `GEMINI_API_KEY`) and `GeminiProvider` conform to identical Zod-validated JSON schemas across all 5 modules. Zero test bypasses of allergen, floor, or medical guardrails. |
| `NFR-P5-002` | **Latency, Quotas & Cost Accounting** | Deterministic endpoints P95 `< 250ms`; PDF generation `< 1000ms` P95; `UserThrottlerGuard` (`5–15 req/min`) + `AiUsageLog` daily quotas (`FREE`: `30` req/day & `50k` tokens; `PRO`: `250` req/day & `500k` tokens) returning `429` on exhaustion. `AiUsageLog` tracks `modelName` and `estimatedCostUsd`. |
| `NFR-P5-003` | **Security, Prompt Isolation & BFF** | Class-level `JwtAuthGuard`, `ParseUUIDPipe`, owner scoping (`404` on cross-user), untrusted JSON prompt fencing, deterministic 0-allergen & calorie-floor enforcement, escaped PDF strings, and Next.js BFF `ALLOWED_PROXY_PREFIXES` + `SENSITIVE_CACHE_PREFIXES` (`no-store, private`) with `arrayBuffer()` PDF streaming. |
| `NFR-P5-004` | **UX, Accessibility & Anti-Slop** | Zero horizontal overflow (`scrollWidth <= clientWidth` at `390x844`), `>= 44x44px` touch targets, `tabular-nums`, WCAG AA contrast in `dark`/`light`, zero banned blur/gradient clichés, complete error/loading/empty states. |
| `NFR-P5-005` | **Backward Compatibility & Idempotency** | Zero breaking changes to Phase 0–4 routes; `x-idempotency-key` inside `prisma.$transaction` on `apply-adjustment`, `meal-plans/generate`, and `reports/weekly/generate`. |

---

## 5. Testable Acceptance Criteria (`AC-P5-001` – `AC-P5-008`)

1. **`AC-P5-001` (Transformation Status & Honesty):** `< 2` weigh-ins emits `INSUFFICIENT_DATA` (`recommendedCalorieDelta: 0`, null velocity); `>= 7` days / `>= 2` weigh-ins classifies `PLATEAU` / `TOO_FAST_LOSS` / `TOO_FAST_GAIN` / `ON_TRACK` with separate `factsUsed` and `estimates`.
2. **`AC-P5-002` (Bounded Delta, Floor & Human Authority):** Evaluates safely (`[-250, +250]`, `>= 1200/1350/1500` floor, `safetyFloorApplied: true` when clamped) without mutating goals until explicit `POST /api/v1/transformation/apply-adjustment` (`confirmAdjustment: true`, `x-idempotency-key`); duplicate apply returns `409 Conflict`.
3. **`AC-P5-003` (Allergen-Safe 7-Day Meal Plan & Slot Swap):** Strictly excludes `UserProfile.allergies` (including compound plant foods like `Peanut Butter`, `Soy Milk`, `Almond Milk`) and enforces `dietaryPreferences`, cuisine, and cooking time across generation & `POST /slots/:slotId/substitute`.
4. **`AC-P5-004` (Consolidated Grocery List & BOLA):** Deduplicates and sums quantities across categories; persistent checkbox toggle; cross-user access returns `404`.
5. **`AC-P5-005` (Recovery-Grounded Workout Assistant):** Grounds adaptations in `ExerciseCatalogItem` & `SleepRecoveryLog`; blocks/replaces `STOP` movement patterns with `recoveryCautionApplied: true`, `isClinicalDiagnostic: false`, and medical referral disclaimer.
6. **`AC-P5-006` (Multi-Turn Coach, Quick Chips, Quotas & Legacy Route):** Persists `CoachThread`/`CoachMessage` with `contextCitations`; handles quick chips; enforces daily quota (`429`); preserves `POST /api/v1/ai/workout/coach`.
7. **`AC-P5-007` (Weekly Report & Sanitized PDF):** Accurate 7-day report generation + `GET /api/v1/reports/weekly/:id/pdf` returning valid escaped `%PDF-1.4` bytes with security headers through BFF; cross-user returns `404`.
8. **`AC-P5-008` (Home `/` Hydration & Mobile UI):** Live Transformation Engine card replaces static AI Coach card on `/`, `/coach`, `/nutrition`, `/workout`, `/progress` render cleanly at `390x844` with `0` console errors and `0px` horizontal overflow under `MockLlmProvider`.
