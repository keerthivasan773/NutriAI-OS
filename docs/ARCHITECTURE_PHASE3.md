# NutriAI OS — Phase 3 Architecture Specification (`ARCHITECTURE_PHASE3.md`)

**Status:** `APPROVED — GATE A (ARCHITECTURE & CONTRACTS)`  
**Scope:** Phase 3 — Workout Engine (`Module 5`): Exercise Catalog, Deterministic Split Planner, Active Workout Logger & Rest Timer, Progressive Overload Engine, Personal Record (PR) Detection, and Exercise History Analytics  
**Supersedes / Extends:** [ARCHITECTURE_PHASE1.md](ARCHITECTURE_PHASE1.md), [ARCHITECTURE_PHASE2.md](ARCHITECTURE_PHASE2.md)  
**Target Codebases:**
- `backend/` — NestJS `11.0.1` + Prisma `6.19.3` + PostgreSQL
- `web-app/` — Next.js `16.4.6` App Router + React `19.3.0` + TanStack Query `^5.90.0` + Zustand `^5.0.8` + Zod `^4.1.12`

---

## 1. Executive Summary & Architectural Principles

Phase 3 elevates NutriAI OS from basic workout session logging into a deterministic, equipment-aware **Workout Engine (Module 5)** while maintaining **100% backward compatibility** with existing `WorkoutSession`, `Exercise`, `ExerciseSet`, `PersonalRecord`, and `WorkoutGoal` records, as well as all Phase 0/1 endpoints (`GET /history`, `GET /daily`, `GET /goals`, `GET /session/:sessionId`, `POST /log`, `POST /:sessionId/complete`) and existing Flutter (`nutriai_os/`) and Web (`web-app/`) consumers.

### Key Architectural Invariants
1. **Modular Monolith Extension:** Exercise catalog search, seeding, and user-owned custom exercises live in a dedicated `ExercisesModule` (`backend/src/exercises/`). Split planning, session lifecycle, deterministic progressive overload, atomic PR calculation, and exercise history live in the extended `WorkoutsModule` (`backend/src/workouts/`).
2. **100% Backward-Compatible Persistence & API Contracts:**
   - Existing `WorkoutSession`, `Exercise`, `ExerciseSet`, `PersonalRecord`, and `WorkoutGoal` columns remain intact. All new columns (`Exercise.catalogItemId`, `Exercise.restSeconds`, `WorkoutSession.planDayId`, `PersonalRecord.sessionId`) are nullable (`?`) with `onDelete: SetNull` so deleting a custom exercise, workout plan, or session never breaks historical aggregates.
   - `mapSession` in `backend/src/workouts/workouts.service.ts` preserves every existing response field (`id`, `workoutId`, `workoutName`, `date`, `duration`, `caloriesBurned`, `notes`, `status`, `completedAt`, `exercises[].sets[]`) and appends additive optional fields (`planDayId`, `isCalorieEstimate`, `calorieEstimationMethod`, `exercises[].catalogItemId`, `exercises[].restSeconds`, `newlyUnlockedPrs`).
   - `AiService.generateWorkoutRecommendation` (`backend/src/ai/ai.service.ts`) continues reading `workoutSession`, `workoutGoal`, and `personalRecord` without breaking changes.
3. **Canonical Weight Unit Normalization:**
   - All new/web flows normalize set weights and PR values to canonical **kilograms (`KG`)** at ingest (`POST /api/v1/workouts/log`, `POST /api/v1/workouts/sessions/start`, `PATCH /api/v1/workouts/session/:sessionId`) when `weightUnit` (`'KG' | 'LB'`) is supplied (`1 LB = 0.45359237 KG`, rounded to 2 decimal places).
   - When legacy callers omit `weightUnit`, numeric weights pass through unchanged so historical behavior is preserved.
4. **Epistemic Honesty in Deterministic Engines:**
   - **Split Generator (`split-generator.ts`):** Filters exclusively over persisted `ExerciseCatalogItem` rows matching the user's `TrainingEnvironment`, `availableEquipment`, and `ExperienceLevel` — never fabricates uncatalogued exercise IDs and caps volume safely for `BEGINNER` profiles.
   - **Progressive Overload (`progressive-overload.ts`):** Requires `>= 2` `COMPLETED` sessions containing an exercise before issuing progression recommendations; otherwise emits `INSUFFICIENT_HISTORY` with `confidence: 'LOW'` and zero fake deltas.
   - **PR Calculator (`pr-calculator.ts`):** Computes `ESTIMATED_1RM` via Epley (`weight * (1 + reps / 30)`) strictly for `1 <= reps <= 12` (`reps === 1 => weight`, `null` above `12` reps or `weight <= 0`).
   - **Estimated Calorie Burn (`caloriesBurned`):** Derived on session completion using deterministic MET * bodyweight * duration with explicit `isCalorieEstimate: true` and `calorieEstimationMethod` metadata.
5. **BFF Allowlist & Privacy-Safe Offline Drafts:**
   - `web-app/src/lib/server/bff.ts` adds `'exercises'` to `ALLOWED_PROXY_PREFIXES`.
   - `web-app/src/app/api/v1/[...path]/route.ts` adds `'workouts'` and `'exercises'` to `SENSITIVE_CACHE_PREFIXES` (`Cache-Control: no-store, private`, `Pragma: no-cache`).
   - Active workout draft state and offline mutation queue entries are persisted locally in **IndexedDB** (`nutriai-workout-drafts`) with `x-idempotency-key` keys for safe replay; **no** auth tokens, credentials, or sensitive biometrics are stored in `localStorage`.

---

## 2. System Topology & Data Flow

```mermaid
flowchart LR
    subgraph WebPWA["web-app/ (Next.js App Router PWA)"]
        WorkoutPage["/workout (Split Planner, Active Logger, History & PRs)"]
        WorkoutHooks["hooks/use-workouts.ts (TanStack Query)"]
        WorkoutMath["lib/workout-math.ts (KG/LB, Epley 1RM, Rest Timer)"]
        DraftIDB["IndexedDB Draft & Offline Mutation Queue"]
        Zustand["stores/app-store.ts (weightUnit: kg | lb)"]
    end

    subgraph BFF["Next.js Server BFF"]
        Proxy["/api/v1/[...path] (CSRF + HttpOnly Cookie + no-store)"]
    end

    subgraph NestAPI["backend/ (NestJS Modular Monolith)"]
        ExCtrl["ExercisesController (/api/v1/exercises)"]
        ExSeed["ExercisesSeedService (OnModuleInit)"]
        ExSvc["ExercisesService"]
        WoCtrl["WorkoutsController (/api/v1/workouts)"]
        WoSvc["WorkoutsService (prisma.$transaction)"]
        Idemp["IdempotencyService"]
        SplitGen["domain/split-generator.ts"]
        Overload["domain/progressive-overload.ts"]
        PrCalc["domain/pr-calculator.ts"]
    end

    DB[("PostgreSQL (Prisma ORM)")]

    WorkoutPage --> WorkoutHooks
    WorkoutPage --> WorkoutMath
    WorkoutPage -.-> DraftIDB
    WorkoutPage <--> Zustand
    WorkoutHooks --> Proxy
    Proxy --> ExCtrl
    Proxy --> WoCtrl
    ExCtrl --> Idemp
    ExCtrl --> ExSvc
    ExSeed --> DB
    ExSvc --> DB
    WoCtrl --> Idemp
    WoCtrl --> WoSvc
    WoSvc --> SplitGen
    WoSvc --> Overload
    WoSvc --> PrCalc
    WoSvc --> DB
```

---

## 3. Additive Prisma Schema (`backend/prisma/schema.prisma`)

All existing Phase 0–2 models remain intact. Every new relation on `WorkoutSession`, `Exercise`, `PersonalRecord`, and `User` is optional or non-breaking.

### 3.1 New Enums

```prisma
enum WorkoutSplitType {
  PUSH_PULL_LEGS
  UPPER_LOWER
  FULL_BODY
  BRO_SPLIT
  CUSTOM
}

enum OverloadAction {
  INCREASE_WEIGHT
  INCREASE_REPS
  MAINTAIN
  REDUCE_VOLUME
  RECOVERY_DELOAD
  INSUFFICIENT_HISTORY
}

enum PersonalRecordType {
  MAX_WEIGHT
  ESTIMATED_1RM
  MAX_VOLUME_SET
}
```

> Keeping `PersonalRecord.recordType` as `String` in PostgreSQL guarantees zero migration risk on any existing string rows while enforcing `PersonalRecordType` (`MAX_WEIGHT | ESTIMATED_1RM | MAX_VOLUME_SET`) at the TypeScript domain/service/DTO layer.

### 3.2 Extensions to Existing Models

- **`User`**:
  - `exerciseCatalogItems ExerciseCatalogItem[] @relation("UserCustomExercises")`
  - `workoutPlans WorkoutPlan[]`
- **`WorkoutSession`**:
  - `planDayId String? @db.Uuid`
  - `planDay WorkoutPlanDay? @relation(fields: [planDayId], references: [id], onDelete: SetNull)`
  - `personalRecords PersonalRecord[]`
  - `@@index([userId, date])`
  - `@@index([userId, status, completedAt])`
  - `@@index([planDayId])`
- **`Exercise`**:
  - `catalogItemId String? @db.Uuid`
  - `restSeconds Int?`
  - `catalogItem ExerciseCatalogItem? @relation(fields: [catalogItemId], references: [id], onDelete: SetNull)`
  - `@@index([sessionId])`
  - `@@index([catalogItemId])`
- **`PersonalRecord`**:
  - `sessionId String? @db.Uuid`
  - `session WorkoutSession? @relation(fields: [sessionId], references: [id], onDelete: SetNull)`
  - `@@index([userId, exerciseName, recordType])`
  - `@@index([userId, achievedDate])`

### 3.3 New Models

```prisma
model ExerciseCatalogItem {
  id                 String                @id @default(uuid()) @db.Uuid
  seedKey            String?               @unique
  createdByUserId    String?               @db.Uuid
  name               String
  aliases            String[]              @default([])
  primaryMuscle      String
  secondaryMuscles   String[]              @default([])
  equipment          String
  movementPattern    String
  visualCategory     String                @default("STRENGTH")
  environment        TrainingEnvironment[] @default([])
  difficulty         ExperienceLevel       @default(BEGINNER)
  instructions       String[]              @default([])
  defaultSets        Int                   @default(3)
  defaultRepMin      Int                   @default(8)
  defaultRepMax      Int                   @default(12)
  defaultRestSeconds Int                   @default(90)
  isCompound         Boolean               @default(false)
  isVerified         Boolean               @default(false)
  createdAt          DateTime              @default(now())
  updatedAt          DateTime              @updatedAt

  createdByUser      User?                 @relation("UserCustomExercises", fields: [createdByUserId], references: [id], onDelete: Cascade)
  loggedExercises    Exercise[]
  planExercises      WorkoutPlanExercise[]

  @@index([primaryMuscle, isVerified])
  @@index([equipment])
  @@index([movementPattern])
  @@index([createdByUserId])
  @@index([name])
}

model WorkoutPlan {
  id              String              @id @default(uuid()) @db.Uuid
  userId          String              @db.Uuid
  name            String
  splitType       WorkoutSplitType
  daysPerWeek     Int
  environment     TrainingEnvironment
  experienceLevel ExperienceLevel     @default(BEGINNER)
  isActive        Boolean             @default(true)
  notes           String?
  createdAt       DateTime            @default(now())
  updatedAt       DateTime            @updatedAt

  user            User                @relation(fields: [userId], references: [id], onDelete: Cascade)
  days            WorkoutPlanDay[]

  @@index([userId, isActive])
}

model WorkoutPlanDay {
  id               String                @id @default(uuid()) @db.Uuid
  planId           String                @db.Uuid
  dayNumber        Int
  name             String
  focusMuscles     String[]              @default([])
  estimatedMinutes Int                   @default(45)
  createdAt        DateTime              @default(now())

  plan             WorkoutPlan           @relation(fields: [planId], references: [id], onDelete: Cascade)
  exercises        WorkoutPlanExercise[]
  sessions         WorkoutSession[]

  @@unique([planId, dayNumber])
  @@index([planId])
}

model WorkoutPlanExercise {
  id              String               @id @default(uuid()) @db.Uuid
  planDayId       String               @db.Uuid
  catalogItemId   String?              @db.Uuid
  exerciseName    String
  muscleGroup     String
  equipment       String
  movementPattern String
  orderIndex      Int
  targetSets      Int
  repRangeMin     Int
  repRangeMax     Int
  restSeconds     Int                  @default(90)
  targetRpe       Float?
  notes           String?

  planDay         WorkoutPlanDay       @relation(fields: [planDayId], references: [id], onDelete: Cascade)
  catalogItem     ExerciseCatalogItem? @relation(fields: [catalogItemId], references: [id], onDelete: SetNull)

  @@index([planDayId, orderIndex])
  @@index([catalogItemId])
}
```

---

## 4. Backend Modules & API Contracts (`backend/src/`)

### 4.1 `ExercisesModule` (`backend/src/exercises/`)

#### Seed Dataset & Startup Seeding (`data/exercise-catalog.seed.ts` & `exercises-seed.service.ts`)
- Implements `OnModuleInit` following `FoodsSeedService` (`backend/src/foods/foods-seed.service.ts`).
- Skipped automatically when `process.env.NODE_ENV === 'test'` or `process.env.AUTO_SEED_EXERCISE_CATALOG === 'false'`.
- Seeds **~56 curated global exercises** (`createdByUserId: null`, `isVerified: true`) idempotently via `prisma.exerciseCatalogItem.upsert({ where: { seedKey }, ... })`, aligned with canonical `AVAILABLE_EQUIPMENT_OPTIONS` (`BODYWEIGHT`, `DUMBBELLS`, `BARBELL`, `KETTLEBELL`, `RESISTANCE_BANDS`, `PULL_UP_BAR`, `BENCH`, `CABLE_MACHINE`, `SQUAT_RACK`, `CARDIO_MACHINE`) across `PUSH`, `PULL`, `LEGS`, `CORE`, and `CARDIO` movement patterns.

#### `ExercisesController` (`@Controller('api/v1/exercises')`, `@UseGuards(JwtAuthGuard)`)

| Method & Path | Query / Body / Params | Behavior & Authorization | Status Codes |
|---|---|---|---|
| `GET /api/v1/exercises/catalog` | Query: `q?` (`0..80`), `muscleGroup?`, `equipment?`, `movementPattern?`, `environment?`, `difficulty?`, `scope?` (`ALL \| SYSTEM \| CUSTOM`), `limit?` (`1..50`, default `20`), `offset?` (`>= 0`) | Visibility filter: `createdByUserId IS NULL OR createdByUserId = userId`. Matches `q` case-insensitively via Prisma parameterized queries. Returns `{ items, meta: { total, limit, offset } }`. | `200`, `400`, `401` |
| `GET /api/v1/exercises/:id` | Param: `id` (`ParseUUIDPipe`) | Returns `ExerciseCatalogItem` only if `createdByUserId === null || createdByUserId === userId`. | `200`, `400`, `401`, `404` |
| `POST /api/v1/exercises/custom` | Header: `x-idempotency-key?` (`CREATE_CUSTOM_EXERCISE`); Body: `CreateCustomExerciseDto` | Creates private exercise with `createdByUserId = userId`, `seedKey = null`, `isVerified = false`. | `201`, `400`, `401`, `409` |
| `DELETE /api/v1/exercises/custom/:id` & `DELETE /api/v1/exercises/:id` | Param: `id` (`ParseUUIDPipe`) | Returns `404` if missing or owned by another user; `403` if `createdByUserId === null`; deletes when `createdByUserId === userId`. | `200`, `400`, `401`, `403`, `404` |

### 4.2 `WorkoutsModule` (`backend/src/workouts/`)

#### Hardening of Existing & Extended Session Endpoints
- Enforce `ParseUUIDPipe` on `:sessionId` and `:planId` params.
- Tighten `workout.dto.ts`: `{ allowNaN: false, allowInfinity: false }`, `weight` `0..1500`, `reps` `0..500`, `rpe` `0..10`, `duration` `1..600`, `caloriesBurned` `0..5000`, `exercises` `1..40` items, `sets` `1..30` items, plus string `@MaxLength` bounds.
- Preserve 100% compatibility on `/history`, `/daily`, `/goals`, `/session/:sessionId`, `/log`, `/:sessionId/complete`, with `POST /:sessionId/complete` supporting `x-idempotency-key` and atomic `prisma.$transaction` conditional update (`status: { not: 'COMPLETED' }`) + PR evaluation + deterministic MET calorie estimate (`isCalorieEstimate: true`).

#### Phase 3 Endpoints (`@Controller('api/v1/workouts')`, `@UseGuards(JwtAuthGuard)`)

| Method & Path | Query / Body / Params | Behavior & Transaction Scope | Status Codes |
|---|---|---|---|
| `POST /api/v1/workouts/sessions/start` | Header: `x-idempotency-key?`; Body: `{ planDayId?, name?, date?, exercises?, weightUnit? }` | Starts an `IN_PROGRESS` `WorkoutSession` from `planDayId` (pre-populating exercises, rest timers, and previous completed weights) or custom exercises (`404` if `planDayId` unowned). | `201`, `400`, `401`, `404`, `409` |
| `PATCH /api/v1/workouts/session/:sessionId` | Param: `sessionId` (`ParseUUIDPipe`); Header: `x-idempotency-key?`; Body: `{ name?, duration?, notes?, weightUnit?, exercises[] }` | Replaces/updates exercises & sets on an `IN_PROGRESS` owned session inside `prisma.$transaction` (`404` if unowned, `409` if already `COMPLETED`). | `200`, `400`, `401`, `404`, `409` |
| `DELETE /api/v1/workouts/:sessionId` | Param: `sessionId` (`ParseUUIDPipe`) | Verifies `session.userId === userId` (`404` otherwise). Runs `prisma.$transaction`: deletes `WorkoutSession` and reconciles `PersonalRecord` rows for affected `exerciseName`s from remaining `COMPLETED` sessions. | `200`, `400`, `401`, `404` |
| `POST /api/v1/workouts/plans/generate` | Header: `x-idempotency-key?`; Body: `GenerateWorkoutPlanDto` (`splitType`, `daysPerWeek` `2..6`, `environment?`, `experienceLevel?`, `availableEquipment?`, `name?`, `customDays?`, `activate?`) | Generates equipment-matched split (never exceeding user equipment or `BEGINNER` safe set bounds) and atomically activates inside `prisma.$transaction`. | `201`, `400`, `401`, `409` |
| `GET /api/v1/workouts/plans/current` | — | Returns active `WorkoutPlan` (`days` + `exercises`), summary of saved plans, and `suggestedNextDayId`. | `200`, `401` |
| `PATCH /api/v1/workouts/plans/:planId/activate` | Param: `planId` (`ParseUUIDPipe`) | Atomically activates owned plan (`404` if unowned). | `200`, `400`, `401`, `404` |
| `GET /api/v1/workouts/overload-suggestions` | Query: `planDayId?`, `exerciseNames?` | Evaluates last `5` `COMPLETED` sessions via `progressive-overload.ts`; `< 2` completed sessions strictly emits `INSUFFICIENT_HISTORY` (`suggestedWeightKg: null`). | `200`, `400`, `401` |
| `GET /api/v1/workouts/prs` | Query: `exerciseName?` | Lists best `PersonalRecord` records (`MAX_WEIGHT`, `ESTIMATED_1RM`, `MAX_VOLUME_SET`) in canonical KG. | `200`, `401` |
| `GET /api/v1/workouts/exercises/history` | Query: `name` (required), `limit?` (`1..50`) | Returns chronological completed sessions for the exercise, computed per-set `estimated1RmKg` (`null` if `reps > 12`), and PR summary. | `200`, `400`, `401` |

---

## 5. Deterministic Domain Engines (`backend/src/workouts/domain/`)

1. **`split-generator.ts`**: Filters `ExerciseCatalogItem[]` by environment, experience difficulty, and `availableEquipment` (+ `BODYWEIGHT` safe fallback); builds `PUSH_PULL_LEGS`, `UPPER_LOWER`, `FULL_BODY`, `BRO_SPLIT`, or `CUSTOM` splits; caps weekly working sets safely for `BEGINNER` profiles (`<= 12` working sets/session).
2. **`progressive-overload.ts`**: Enforces `< 2` completed sessions -> `INSUFFICIENT_HISTORY`; otherwise classifies `RECOVERY_DELOAD`, `REDUCE_VOLUME`, `INCREASE_WEIGHT`, `INCREASE_REPS`, or `MAINTAIN` citing exact session evidence.
3. **`pr-calculator.ts`**: Evaluates `MAX_WEIGHT`, `ESTIMATED_1RM` (Epley strictly for `1 <= reps <= 12` with `weight > 0`), and `MAX_VOLUME_SET` on completed sets (`isCompleted: true`), plus pure MET-based calorie burn helper tagged as an estimate.

---

## 6. Web PWA Architecture (`web-app/`)

- **BFF Security (`web-app/src/lib/server/bff.ts`, `web-app/src/app/api/v1/[...path]/route.ts`)**: Add `'exercises'` to `ALLOWED_PROXY_PREFIXES` and `'workouts'` + `'exercises'` to `SENSITIVE_CACHE_PREFIXES` (`Cache-Control: no-store, private`).
- **Workout Math (`web-app/src/lib/workout-math.ts`)**: Canonical `KG`/`LB` conversion (`2.20462`), strict `1..12` Epley `1RM`, `MM:SS` wall-clock rest countdown, and volume helpers.
- **Offline Queue & Active Draft (`web-app/src/lib/workout-draft-db.ts`)**: IndexedDB persistence for active in-progress workout sets + pending offline mutations keyed by `x-idempotency-key` with replay-on-reconnect (`0` `localStorage` storage of tokens or biometric PII).
- **UI Route (`web-app/src/app/workout/page.tsx`) & Modular Components (`web-app/src/components/workout/`)**:
  - `SplitPlannerPanel.tsx`
  - `ActiveWorkoutLogger.tsx`
  - `RestTimerBar.tsx`
  - `ExerciseLibraryDrawer.tsx`
  - `OverloadSuggestionsPanel.tsx`
  - `PrAndHistoryPanel.tsx`
