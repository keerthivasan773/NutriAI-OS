# NutriAI OS — Phase 1 Architecture Specification (`ARCHITECTURE_PHASE1.md`)

**Status:** `PROPOSED — GATE A (ARCHITECTURE & CONTRACTS)`  
**Scope:** Phase 1 — Core Platform, Smart Onboarding (`M1`), Initial Metabolic Engine (`M2` Baseline), Dashboard v1 (`M10`), Settings/Units (`M14`), and RBAC/Tier Foundation (`M15`)  
**Governing Blueprint:** [nutriai_os_blueprint.md](file:///C:/Users/keerthivasan/.gemini/antigravity/brain/2fd43209-e3e2-4a39-a71e-c236fc843e6a/nutriai_os_blueprint.md)  
**Target Codebases (Unmodified at Gate A):** `backend/` (NestJS 11 + Prisma 6.19.3 + PostgreSQL) and `web-app/` (Next.js 16.4.6 App Router + React 19 + TanStack Query v5 + Zustand v5 + Zod v4)

---

## 1. Architectural Alignment & Monolith-First Decision (ADR-001)

### Context
`backend/` is a Modular Monolith (`AuthModule`, `UsersModule`, `NutritionModule`, `WorkoutsModule`, `AiModule`, `CommonModule`, `PrismaModule`). Currently `UsersController` at `backend/src/users/users.controller.ts` exposes **0 endpoints** (`@Controller('users')`), and `User` in `backend/prisma/schema.prisma` contains only `id`, `email`, `passwordHash`, `name`, `createdAt`, `updatedAt`. Meanwhile, `NutritionService.getDailyNutrition` already queries `NutritionGoal` (`where: { userId }`) and falls back to hardcoded defaults (`2000 kcal`, `150g P`, `250g C`, `70g F`, `2500ml water`) when absent.

### Decision
1. **Extend `UsersModule` inside the existing NestJS Modular Monolith** (no separate profile microservice).
2. **Align route prefix** of `UsersController` from `@Controller('users')` to `@Controller('api/v1/users')`, matching `AuthController`, `NutritionController`, `WorkoutsController`, and `AiController`.
3. **Zero breaking changes to `NutritionService`:** Completing onboarding (`POST /api/v1/users/me/onboarding`) or updating goals (`PUT /api/v1/users/me/goals`) atomically upserts `NutritionGoal` inside the same `prisma.$transaction`, immediately hydrating `GET /api/v1/nutrition/daily` with personalized targets.
4. **Canonical Metric Storage:** All weights (`kg`) and lengths (`cm`) are stored canonically in SI units in PostgreSQL; `weightUnit` (`KG` | `LB`) and `lengthUnit` (`CM` | `IN`) govern display and client-side conversion only.
5. **Reuse Next.js BFF Proxy:** `web-app/src/app/api/v1/[...path]/route.ts` already proxies all HTTP methods (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`), query strings, `x-idempotency-key`, and `HttpOnly` cookie Bearer tokens to `${NUTRIAI_API_URL}/api/v1/*` (with single-flight refresh & path allowlist hardening per `SECURITY_PHASE1.md`).

### System Topology (Phase 1 Delta)

```mermaid
flowchart LR
    subgraph WebPWA["web-app/ (Next.js App Router)"]
        OnboardingUI["/onboarding (Multi-Step Wizard)"]
        SettingsUI["/settings (Profile, Goals, Units, Theme)"]
        DashUI["/ (Dashboard v1 + Onboarding CTA)"]
        RQ["TanStack Query Hooks + Zod Contracts"]
        Zustand["useAppStore (Units, Theme) + Onboarding Draft"]
    end

    subgraph BFF["Next.js Server BFF"]
        Proxy["/api/v1/[...path] (HttpOnly Cookie -> Bearer)"]
    end

    subgraph NestAPI["backend/ (NestJS Modular Monolith)"]
        UsersCtrl["UsersController (/api/v1/users/me/*)"]
        UsersSvc["UsersService (Transactional Orchestration)"]
        Metabolic["MetabolicCalculator (Pure Domain Logic)"]
        Idemp["IdempotencyService (POST /onboarding)"]
        NutritionSvc["NutritionService (Reads NutritionGoal)"]
    end

    DB[("PostgreSQL (Prisma ORM)")]

    OnboardingUI --> RQ
    SettingsUI --> RQ
    DashUI --> RQ
    OnboardingUI -.-> Zustand
    SettingsUI <--> Zustand
    RQ --> Proxy --> UsersCtrl
    UsersCtrl --> Idemp
    UsersCtrl --> UsersSvc
    UsersSvc --> Metabolic
    UsersSvc --> DB
    NutritionSvc --> DB
```

---

## 2. Additive Prisma Schema Extensions (`backend/prisma/schema.prisma`)

All 14 existing Prisma models remain **100% backward-compatible**. Every new column on `User` is nullable or defaulted.

### 2.1 New Enums

```prisma
enum UserRole {
  USER
  ADMIN
}

enum PlanTier {
  FREE
  PRO
}

enum BiologicalSex {
  MALE
  FEMALE
  OTHER
  PREFER_NOT_TO_SAY
}

enum ActivityLevel {
  SEDENTARY
  LIGHTLY_ACTIVE
  MODERATELY_ACTIVE
  VERY_ACTIVE
  EXTRA_ACTIVE
}

enum ExperienceLevel {
  BEGINNER
  INTERMEDIATE
  ADVANCED
}

enum TrainingEnvironment {
  GYM
  HOME
  MIXED
}

enum WeightUnit {
  KG
  LB
}

enum LengthUnit {
  CM
  IN
}

enum ThemePreference {
  DARK
  LIGHT
}

enum AiCoachTone {
  SUPPORTIVE
  DIRECT
  ANALYTICAL
}

enum TransformationGoalType {
  MUSCLE_GAIN
  FAT_LOSS
  LEAN_GAIN
  RECOMP
  GENERAL_FITNESS
  STRENGTH
}

enum BodyFatEstimationMethod {
  NAVY_TAPE
  BIA
  CALIPER
  USER_ENTERED
}
```

### 2.2 Additive Extensions to `User`
- `role UserRole @default(USER)`
- `planTier PlanTier @default(FREE)`
- `deletedAt DateTime?`
- Relations: `profile UserProfile?`, `transformationGoals TransformationGoal[]`, `bodyMeasurements BodyMeasurement[]`

### 2.3 New Models (`UserProfile`, `BodyMeasurement`, `TransformationGoal`)

- **`UserProfile`**: `userId` (`@unique @db.Uuid`), `age`, `sex`, `heightCm`, `startingWeightKg`, `currentWeightKg`, `targetWeightKg`, `activityLevel`, `experienceLevel`, `trainingEnvironment`, `availableEquipment` (`String[]`), `dietaryPreferences` (`String[]`), `allergies` (`String[]`), `regionalCuisine`, `sleepTargetHours`, `wakeTime`, `bedTime`, `weightUnit`, `lengthUnit`, `themePreference`, `aiCoachTone`, `onboardingCompletedAt`.
- **`BodyMeasurement`**: `userId` (`@db.Uuid`), `measuredAt`, `waistCm`, `chestCm`, `shouldersCm`, `armsCm`, `thighsCm`, `hipsCm`, `neckCm`, `estimatedBodyFatPct`, `estimationMethod` (`BodyFatEstimationMethod?`), `uncertaintyPct`. (`@@index([userId, measuredAt])`)
- **`TransformationGoal`**: `userId` (`@db.Uuid`), `goalType`, `targetRateKgPerWeek`, `bmrKcal`, `tdeeKcal`, `targetCalories`, `targetProteinG`, `targetCarbsG`, `targetFatG`, `targetFiberG`, `targetWaterMl`, `calculationMethod`, `uncertaintyPct`, `safetyFloorApplied`, `projectedMilestones` (`Json`), `isActive`. (`@@index([userId, isActive])`)

---

## 3. NestJS Endpoints & Contracts (`/api/v1/users/me/...`)

All routes reside in `UsersController` (`@ApiTags('Users')`, `@ApiBearerAuth()`, `@UseGuards(JwtAuthGuard)`, `@Controller('api/v1/users')`) with `userId` derived exclusively from `@CurrentUser('id')`:

| Method & Path | Purpose | Idempotency | Response Status |
|---|---|---|---|
| `GET /api/v1/users/me/profile` | Fetch user identity (`role`, `planTier`), `UserProfile`, latest `BodyMeasurement`, and `onboardingCompleted` flag | N/A | `200 OK` |
| `PUT /api/v1/users/me/profile` | Partial update of profile attributes, preferences, units, theme, or display name | Natural upsert | `200 OK` |
| `POST /api/v1/users/me/onboarding` | Atomic transaction: upsert `UserProfile`, optional `BodyMeasurement`, compute TDEE/macros/milestones, create active `TransformationGoal`, upsert `NutritionGoal` | `x-idempotency-key` (`COMPLETE_ONBOARDING`) | `201 Created` |
| `GET /api/v1/users/me/goals` | Fetch active `TransformationGoal`, synced `NutritionGoal`, and `metabolicSummary` | N/A | `200 OK` |
| `PUT /api/v1/users/me/goals` | Update goal type, weekly rate, recalculate from profile, or safe manual calorie/macro overrides; sync `NutritionGoal` | N/A | `200 OK` |

---

## 4. Deterministic TDEE, Macro & Milestone Engine (`MetabolicCalculator`)

Implemented as a pure domain module `backend/src/users/domain/metabolic-calculator.ts`:
1. **BMR (Mifflin-St Jeor 1990):** `10*W_kg + 6.25*H_cm - 5*Age` + (`+5` Male, `-161` Female, `-78` Sex-Neutral Midpoint when `sex` is `null | OTHER | PREFER_NOT_TO_SAY`).
2. **TDEE Multipliers:** `SEDENTARY=1.2`, `LIGHTLY_ACTIVE=1.375`, `MODERATELY_ACTIVE=1.55`, `VERY_ACTIVE=1.725`, `EXTRA_ACTIVE=1.9`, outputting uncertainty band `±10%` (`±12%` for neutral midpoint).
3. **Caloric Safety Floors:** `MALE >= 1500 kcal`, `FEMALE >= 1200 kcal`, neutral/minor `>= 1350 kcal`. Automatic clamping sets `safetyFloorApplied: true`; manual overrides below floor return `400 Bad Request`.
4. **US Navy Tape Body-Fat Estimate (Optional):** When `estimationMethod === 'NAVY_TAPE'` and `estimatedBodyFatPct` is omitted, computes Navy formula from `waistCm`, `neckCm`, `heightCm` (and `hipsCm` for `FEMALE`); defaults `uncertaintyPct = 3.5`.
5. **Macros & Hydration:** Bounded protein (`1.6–2.0 g/kg` capped against BMI-28.75 reference weight), minimum healthy fat floor (`>= 0.6 g/kg` / `25%` kcal), minimum `50g` carbs, fiber (`14g/1000 kcal` clamped `25–45g`), water (`35 ml/kg` clamped `2000–4500 ml`).
6. **Projected Milestones:** Emits 4-week checkpoints labeled clearly as `isEstimate: true` with `±20%` pace variance band.

---

## 5. Next.js `web-app/` Architecture

- **Zod Contracts & Client (`web-app/src/lib/contracts/api.ts`, `client.ts`):** Mirrors backend DTOs and response envelopes; adds `getUserProfile`, `updateUserProfile`, `completeOnboarding`, `getUserGoals`, `updateUserGoals`.
- **Hooks (`web-app/src/hooks/use-user-profile.ts`):** `useUserProfile`, `useUserGoals`, `useCompleteOnboardingMutation`, `useUpdateProfileMutation`, `useUpdateGoalsMutation` syncing unit/theme preferences with `useAppStore`.
- **Routes:**
  - `/onboarding`: 5-step mobile-first wizard (`Basics & Units`, `Body & Optional Measurements`, `Training & Equipment`, `Diet, Allergies & Sleep`, `Goal & Live Metabolic Review`) with Zustand draft persistence (`nutriai-onboarding-draft`).
  - `/settings`: Account, Theme, Units (`kg`/`lb`, `cm`/`in`), Body Profile editing, and Transformation Goal management.
  - `/`: Dashboard v1 with Onboarding CTA banner when incomplete, Transformation Status & Milestone card when complete, and personalized Calories/Macros/Water progress bars.
