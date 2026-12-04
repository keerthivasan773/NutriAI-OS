# PRD — Phase 1: Core Platform, Onboarding, Dashboard v1 & Settings

- **PRD ID:** `PRD-NUTRIAI-P1`
- **Version:** `1.0.0`
- **Status:** `PROPOSED_FOR_IMPLEMENTATION`
- **Parent Spec:** [PROJECT.md](../PROJECT.md)
- **Baseline:** Extends existing `backend/` (`NestJS 11`, `Prisma 6`, 14 existing models) and `web-app/` (`Next.js 16`, `React 19`, `Zustand`, `TanStack Query`, `Zod`).

---

## 1. Phase 1 Scope & Target Personas

| Persona ID | Role | Primary Goal |
|---|---|---|
| `PER-01` | New / Returning General User (`USER`, `FREE`) | Complete fast (<3 min) mobile onboarding, get honest calorie/macro/milestone targets, track daily nutrition/water/workout on Dashboard v1, and customize units/theme/preferences. |
| `PER-02` | Pro Subscriber (`USER`, `PRO`) | Same Phase 1 foundation with `planTier: PRO` persisted and exposed cleanly for Phase 5+ AI quota differentiation. |
| `PER-03` | Platform Admin (`ADMIN`) | Role-protected identity foundation (`USER`/`ADMIN`) preventing non-admin access to future admin routes. |

---

## 2. Ubiquitous Domain Language & Canonical Units

- **Canonical Storage Units:** Backend stores weight in `kg`, length/height/circumference in `cm`, liquid volume in `ml`, energy in `kcal`, macros in `g`, and time-of-day as `HH:mm` (24-hour string).
- **UI Display Conversions:**
  - `1 kg = 2.20462 lb` (rounded to 1 decimal place for display).
  - `1 in = 2.54 cm` (rounded to 1 decimal place for display; height in `in` or `ft/in`).
- **Measured Input vs. Estimate Distinction:**
  - *Measured Inputs:* User-entered `heightCm`, `currentWeightKg`, `targetWeightKg`, `waistCm`, `chestCm`, `shouldersCm`, `armsCm`, `thighsCm`, `hipsCm`, `neckCm`.
  - *Calculated Estimates:* `estimatedBodyFatPct`, `estimatedBmr`, `estimatedTdee`, `targetCalories`, `targetProteinG`, `targetCarbsG`, `targetFatG`, `projectedMilestones`.

---

## 3. Functional Requirements (FR)

### 3.1 Identity, Role & Freemium PlanTier Foundation (`REQ-AUTH-P1`)

- **`FR-P1-001` User Role & PlanTier Persistence**
  - Extend `User` model with `role` (`USER` | `ADMIN`, default `USER`), `planTier` (`FREE` | `PRO`, default `FREE`), and `deletedAt` (`DateTime?`, default `null`).
  - All existing `User` rows backfilled to `role = USER`, `planTier = FREE`.
- **`FR-P1-002` Auth & Session Projection**
  - `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `POST /api/v1/auth/refresh`, and Next.js BFF `GET /api/auth/session` must include `{ id, email, name, role, planTier, onboardingCompletedAt }` in user session payloads.
  - Registration must reject or ignore client-supplied `role`, `planTier`, or `userId` (`ValidationPipe` with `forbidNonWhitelisted: true` returns `400 Bad Request`).
- **`FR-P1-003` Server-Side RBAC & Soft-Delete Guard**
  - Implement reusable `@Roles(...)` decorator + `RolesGuard` checking `req.user.role` against DB/JWT claims. Non-admin requests to admin-protected routes must return `403 Forbidden`.
  - Soft-deleted users (`deletedAt != null`) must be denied login and JWT validation (`401 Unauthorized`).

---

### 3.2 Module 1: Smart Onboarding & Body Assessment (`REQ-M1`)

- **`FR-P1-101` Personal Profile & Biometric Capture**
  - Endpoint `POST /api/v1/users/me/onboarding` (idempotent via `x-idempotency-key`) and `GET/PUT /api/v1/users/me/profile` accept and validate:
    - `age`: integer, `13..100` (inclusive). If `age < 18`, flag `minorAdvisory: true` in assessment metadata and apply conservative calorie floor.
    - `sex`: optional nullable enum `MALE | FEMALE | OTHER | PREFER_NOT_TO_SAY | null`.
    - `heightCm`: float, `100.0..250.0`.
    - `currentWeightKg`: float, `30.0..300.0`.
    - `targetWeightKg`: float, `30.0..300.0`.
    - `activityLevel`: enum `SEDENTARY | LIGHTLY_ACTIVE | MODERATELY_ACTIVE | VERY_ACTIVE | EXTRA_ACTIVE`.
    - `experienceLevel`: enum `BEGINNER | INTERMEDIATE | ADVANCED`.
- **`FR-P1-102` Training Environment, Equipment, Diet, Allergies & Sleep**
  - `trainingEnvironment`: enum `GYM | HOME | MIXED`.
  - `availableEquipment`: string array (max 25 items) from canonical values (`BODYWEIGHT`, `DUMBBELLS`, `BARBELL`, `KETTLEBELL`, `RESISTANCE_BANDS`, `PULL_UP_BAR`, `BENCH`, `CABLE_MACHINE`, `SQUAT_RACK`, `CARDIO_MACHINE`, `FULL_GYM`). When `GYM`, may default/allow `FULL_GYM`.
  - `dietaryPreferences`: string array (max 15 items) e.g. `NO_RESTRICTION`, `VEGETARIAN`, `EGGETARIAN`, `VEGAN`, `PESCATARIAN`, `HALAL`, `JAIN`, `KETO`, `HIGH_PROTEIN`.
  - `allergies`: string array (max 20 items, each `1..40` chars, trimmed, sanitized) e.g. `DAIRY`, `PEANUTS`, `TREE_NUTS`, `GLUTEN`, `SOY`, `EGGS`, `SHELLFISH`, `FISH`.
  - `regionalCuisine`: optional nullable string (`NORTH_INDIAN`, `SOUTH_INDIAN`, `PAN_INDIAN`, `GLOBAL`, etc., max 40 chars).
  - `sleepTargetHours`: float, `4.0..12.0` (step `0.5` allowed).
  - `wakeTime`: regex `^([01]\d|2[0-3]):[0-5]\d$`.
  - `bedTime`: regex `^([01]\d|2[0-3]):[0-5]\d$`.
- **`FR-P1-103` Optional Body Measurements & Body-Fat Estimate**
  - Optional circumference inputs (stored in `BodyMeasurement` in `cm`; converted in UI when `lengthUnit === 'in'`):
    - `waistCm` (`40..200`), `chestCm` (`50..200`), `shouldersCm` (`60..200`), `armsCm` (`15..80`), `thighsCm` (`25..120`), `hipsCm` (`50..200`), `neckCm` (`25..70`).
  - Optional body-fat estimate fields:
    - `estimatedBodyFatPct`: float `3.0..65.0`.
    - `estimationMethod`: enum `NAVY_TAPE | BIA | CALIPER | USER_ENTERED`.
    - `uncertaintyPct`: float `1.0..15.0` (server defaults if omitted: `NAVY_TAPE: 3.5`, `BIA: 4.0`, `CALIPER: 3.0`, `USER_ENTERED: 5.0`).
  - If `estimationMethod === 'NAVY_TAPE'` and `estimatedBodyFatPct` is omitted, server calculates US Navy tape estimate when `waistCm`, `neckCm`, `heightCm` (plus `hipsCm` for `FEMALE`) are present; otherwise returns `400 Bad Request` stating required tape fields.
  - Response and UI must display an explicit label: `"Estimated body fat (±X.X% via <Method>) — not a clinical DEXA measurement."`
- **`FR-P1-104` Transformation Goal Selection & Deterministic Target Engine**
  - Create active `TransformationGoal` (`isActive: true`, deactivating any prior active goal atomically in a Prisma `$transaction`) with:
    - `goalType`: enum `MUSCLE_GAIN | FAT_LOSS | LEAN_GAIN | RECOMP | GENERAL_FITNESS | STRENGTH`.
    - `targetRateKgPerWeek`: float bounded by safety limits:
      - `FAT_LOSS`: `-1.0` to `-0.2` kg/week (default `-0.5`).
      - `MUSCLE_GAIN` / `STRENGTH`: `0.0` to `+0.5` kg/week (default `+0.25`).
      - `LEAN_GAIN`: `+0.1` to `+0.35` kg/week (default `+0.2`).
      - `RECOMP` / `GENERAL_FITNESS`: `-0.2` to `+0.2` kg/week (default `0.0`).
  - Deterministic server-side calculation (Mifflin-St Jeor + Activity Multiplier `1.2 / 1.375 / 1.55 / 1.725 / 1.9`):
    - If `sex` is `OTHER | PREFER_NOT_TO_SAY | null`, use midpoint offset (`-78`) between male (`+5`) and female (`-161`) and record `bmrAssumption: 'NEUTRAL_MIDPOINT'` in assessment metadata.
    - Apply calorie adjustment `targetRateKgPerWeek * 7700 / 7` kcal/day.
    - Enforce safe minimum caloric floor (`>= 1500` kcal if `MALE`, `>= 1200` kcal if `FEMALE`, `>= 1350` kcal if unspecified/neutral or minor; clamp and set `safetyFloorApplied: true`).
    - Compute macros (`targetProteinG` at `1.6–2.2 g/kg` based on goal/weight, `targetFatG` `>= 0.7 g/kg` or `25%` kcal, remainder `targetCarbsG` `>= 50g`).
    - Compute water goal (`clamp(round(currentWeightKg * 35), 1500, 5000)` ml).
    - Upsert existing `NutritionGoal` table with computed `calories`, `protein`, `carbohydrates`, `fat`, `water` (preserving `fiber: 30`, `sugar: 50`, `sodium: 2300` defaults if creating) so Phase 0/1 nutrition tracking immediately uses personalized targets.
- **`FR-P1-105` Milestone Timeline & Epistemic Labeling**
  - `TransformationGoal.projectedMilestones` JSON stores `[{ week: number, projectedWeightKg: number, label: string, isEstimate: true }]` plus `{ bmrEstimate, tdeeEstimate, calculationMethod: 'MIFFLIN_ST_JEOR', uncertaintyKcalPct: 10, measuredInputs: {...} }`.
  - Onboarding summary screen (`/onboarding` final step) visibly separates **Your Measured Inputs** from **Initial Calculated Estimates** (TDEE, Calories, Macros, Body Fat if provided, Projected Milestone Timeline) and sets `UserProfile.onboardingCompletedAt`.
- **`FR-P1-106` Multi-Step Mobile Wizard & Draft Persistence**
  - Frontend route `/onboarding` implements a 5-step mobile-first wizard (`1. Basics & Units`, `2. Body & Optional Measurements`, `3. Training & Equipment`, `4. Diet, Allergies & Sleep`, `5. Goal & Review`).
  - Unsubmitted wizard inputs persist in Zustand (`localStorage` draft key `nutriai-onboarding-draft`) so page refresh does not lose progress; cleared upon `201/200` completion.
  - Users can skip optional body measurements/body fat without blocking completion.

---

### 3.3 Module 10: Daily Transformation Dashboard v1 (`REQ-M10`)

- **`FR-P1-201` Onboarding Status & Goal Header**
  - When `authenticated === true`:
    - If `onboardingCompletedAt === null`, render a high-visibility `"Complete Your Body Assessment"` CTA card linking to `/onboarding` (dismissible only per session, never hides permanently until completed).
    - If `onboardingCompletedAt !== null`, display active `TransformationGoal` badge (`goalType`), target weekly rate (in user's `kg` or `lb`), and next projected milestone labeled as `Estimate`.
- **`FR-P1-202` Calories & Macros Summary Card**
  - Fetch `GET /api/v1/nutrition/daily?date=YYYY-MM-DD` (backed by updated `NutritionGoal`).
  - Display consumed vs. target `Calories (kcal)`, `Protein (g)`, `Carbs (g)`, `Fat (g)`, remaining kcal, and progress bar using `tabular-nums`.
- **`FR-P1-203` Today's Workout Card**
  - Fetch `GET /api/v1/workouts/daily?date=YYYY-MM-DD`.
  - Display workout name, exercise count, duration, and status (`PLANNED` / `IN_PROGRESS` / `COMPLETED`), or honest empty state (`"No workout logged today"`) with CTA to `/workout`.
- **`FR-P1-204` Hydration Card & Quick-Add**
  - Display total water consumed today vs. `NutritionGoal.water` in `L` and `ml`.
  - Provide `+250ml` and `+500ml` quick-add buttons calling `POST /api/v1/nutrition/water` with `x-idempotency-key` and optimistic TanStack Query update + rollback on error.
- **`FR-P1-205` Honest Phase 1 Scope Cards**
  - Modules scheduled for Phases 2–5 (7-day weight trend, steps/sleep, AI daily nudge) must display honest Phase-gated/empty states linking to available actions—zero hardcoded fake metrics.

---

### 3.4 Module 14: Settings & Personalization (`REQ-M14`)

- **`FR-P1-301` Profile & Biometric Editing**
  - Provide `/settings` and `/settings/profile` (or unified tabbed `/settings`) allowing authenticated users to edit `name`, `age`, `sex`, `heightCm`, `currentWeightKg`, `targetWeightKg`, `activityLevel`, `experienceLevel`, `sleepTargetHours`, `wakeTime`, `bedTime` via `PUT /api/v1/users/me/profile`.
  - Updating biometrics offers a clear toggle/action `"Recalculate Calorie & Macro Targets"` (`PUT /api/v1/users/me/goals` or flag on profile update) so existing custom goals are never silently overwritten without consent.
- **`FR-P1-302` Unit Preferences (`kg`/`lb`, `cm`/`in`)**
  - Persist `weightUnit` (`kg` | `lb`) and `lengthUnit` (`cm` | `in`) on `UserProfile` via `PUT /api/v1/users/me/profile` and mirror in Zustand `useAppStore`.
  - On session hydration, server preferences override stale local defaults; switching units immediately updates displayed weights/heights/measurements across Onboarding, Dashboard v1, and Settings without page reload.
- **`FR-P1-303` Theme Preference (`dark`/`light`)**
  - Persist `themePreference` (`DARK` | `LIGHT`, default `DARK`) on `UserProfile` and sync with `useAppStore` + `<html data-theme="...">`.
- **`FR-P1-304` Dietary & Training Preferences Editing**
  - Allow editing `trainingEnvironment`, `availableEquipment`, `dietaryPreferences`, `allergies`, `regionalCuisine`, and `aiCoachTone` (`SUPPORTIVE` | `DIRECT` | `ANALYTICAL`) via `PUT /api/v1/users/me/profile`.

---

## 4. Non-Functional Requirements (NFR)

| ID | Category | Measurable Requirement |
|---|---|---|
| `NFR-P1-001` | **Performance** | `GET /users/me/profile`, `POST /users/me/onboarding`, and `GET /nutrition/daily` P95 server latency `< 200ms` under nominal load; mobile Dashboard LCP `< 2.5s` (4G throttling); `CLS < 0.1`. |
| `NFR-P1-002` | **Security (Auth & BFF)** | Web JWT/refresh tokens stored strictly in `HttpOnly; Secure; SameSite=Lax` cookies via Next.js BFF; zero tokens in `localStorage`. `userId` derived exclusively from `JwtAuthGuard` (zero client `userId` trust / IDOR prevention). |
| `NFR-P1-003` | **Security (RBAC & Input)** | NestJS `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })` active globally. `role` and `planTier` cannot be mutated via `/auth/register`, `/users/me/profile`, or `/users/me/onboarding`. Explicit `CORS_ALLOWED_ORIGINS` required when `NODE_ENV=production`. |
| `NFR-P1-004` | **Idempotency & Atomicity** | `POST /api/v1/users/me/onboarding` and `POST /api/v1/nutrition/water` enforce `x-idempotency-key` via `IdempotencyService`; onboarding writes `UserProfile`, optional `BodyMeasurement`, `TransformationGoal`, and `NutritionGoal` in a single atomic Prisma `$transaction`. |
| `NFR-P1-005` | **Accessibility & Responsive UI** | Zero horizontal overflow at `320px`, `360px`, `390px`, `430px`, `768px`, `1280px`. Touch targets `>= 44x44px`. WCAG 2.2 AA contrast (`>= 4.5:1` text) in both `dark` and `light` themes. Full keyboard navigation + `focus-visible` rings. All states implemented (`default`, `hover`, `active`, `focus-visible`, `disabled`, `loading`, `empty`, `error`). |
| `NFR-P1-006` | **Backward Compatibility** | All 14 existing Prisma models and existing `/api/v1/{auth,nutrition,workouts,ai}/*` endpoints remain 100% backward-compatible with `nutriai_os/` (Flutter). |

---

## 5. Phase 1 API Contract Summary (For Backend & Frontend Agents)

| Method & Path | Auth / Header | Request / Behavior | Response |
|---|---|---|---|
| `GET /api/v1/users/me/profile` | `JwtAuthGuard` | Returns user identity (`role`, `planTier`), `UserProfile`, latest `BodyMeasurement`, and active `TransformationGoal`. | `200 OK` |
| `POST /api/v1/users/me/onboarding` | `JwtAuthGuard`, `x-idempotency-key` | Atomic transaction: upserts `UserProfile` + `onboardingCompletedAt`, optional `BodyMeasurement`, active `TransformationGoal`, and `NutritionGoal`. | `201 Created` (or `200` on idempotent replay) |
| `PUT /api/v1/users/me/profile` | `JwtAuthGuard` | Partial update of profile, units (`kg`/`lb`, `cm`/`in`), `themePreference`, diet/training prefs. Rejects `role`/`planTier` (`400`). | `200 OK` |
| `PUT /api/v1/users/me/goals` | `JwtAuthGuard` | Updates or recalculates active `TransformationGoal` and syncs `NutritionGoal`. | `200 OK` |

---

## 6. Testable Acceptance Criteria (Given-When-Then)

### `AC-P1-001` Role & PlanTier Privilege Escalation Blocked
- **Given** an unauthenticated request to `POST /api/v1/auth/register` or an authenticated `USER` calling `PUT /api/v1/users/me/profile`
- **When** the JSON payload includes `"role": "ADMIN"` or `"planTier": "PRO"`
- **Then** the backend returns `400 Bad Request` (`forbidNonWhitelisted`) and the database `User` row remains `role = USER`, `planTier = FREE`.

### `AC-P1-002` Atomic Onboarding Completion & Target Sync
- **Given** a newly registered user with `onboardingCompletedAt = null`
- **When** they complete the 5-step wizard at `/onboarding` (e.g., `28y`, `175cm`, `82kg`, target `75kg`, `MODERATELY_ACTIVE`, `FAT_LOSS`, `-0.5 kg/week`) with `x-idempotency-key`
- **Then** `POST /api/v1/users/me/onboarding` returns `201`, persists `UserProfile` + `TransformationGoal` + `NutritionGoal` in PostgreSQL, sets `onboardingCompletedAt`, displays measured inputs separately from TDEE/macro/milestone estimates, and Dashboard `/` immediately reflects the updated `NutritionGoal` calories/macros/water.

### `AC-P1-003` Safe Caloric Floor Enforcement
- **Given** a user submits `FAT_LOSS` at `-1.0 kg/week` whose calculated TDEE minus deficit falls below the sex/profile floor (`<1200` female, `<1500` male, `<1350` neutral)
- **When** `POST /api/v1/users/me/onboarding` computes targets
- **Then** `targetCalories` is clamped to the safe minimum floor, `safetyFloorApplied: true` is returned, and the UI surfaces a clear safety notice explaining why the deficit was moderated.

### `AC-P1-004` Body-Fat Estimate Epistemic Labeling & Validation
- **Given** a user enters `estimationMethod: "NAVY_TAPE"` without `waistCm` or `neckCm`
- **When** submitting onboarding
- **Then** the server returns `400 Bad Request` specifying missing tape measurements; when valid measurements or `USER_ENTERED` body fat are supplied, the response and UI display `estimatedBodyFatPct`, `estimationMethod`, `uncertaintyPct`, and the non-clinical disclaimer.

### `AC-P1-005` Onboarding Draft Recovery & Idempotent Retry
- **Given** a user completes steps 1–3 of `/onboarding` on a `360px` mobile viewport and refreshes the browser
- **When** `/onboarding` reloads
- **Then** steps 1–3 remain populated from local draft storage; if a network blip triggers retry of `POST /api/v1/users/me/onboarding` with the same `x-idempotency-key`, only one `TransformationGoal` is created.

### `AC-P1-006` Dashboard v1 Mobile Layout & Optimistic Water Logging
- **Given** an authenticated user on `/` at `360x800` viewport
- **When** they tap `+250ml` on the Hydration card
- **Then** the UI updates water intake optimistically (`tabular-nums`), sends `POST /api/v1/nutrition/water` with `x-idempotency-key`, persists to PostgreSQL, and renders with zero horizontal overflow (`scrollWidth <= clientWidth`).

### `AC-P1-007` Settings Unit & Theme Persistence Across Sessions
- **Given** an authenticated user on `/settings` switches `weightUnit` from `kg` to `lb`, `lengthUnit` from `cm` to `in`, and `theme` to `light`
- **When** `PUT /api/v1/users/me/profile` succeeds and the user reloads or signs in on a new browser session
- **Then** `GET /api/v1/users/me/profile` returns `weightUnit: "lb"`, `lengthUnit: "in"`, `themePreference: "LIGHT"`, the UI renders in light mode with `lb`/`in` converted values, and canonical DB values remain stored in `kg`/`cm`.
