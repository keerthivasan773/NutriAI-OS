# PRD — Phase 3: Workout Engine, Exercise Library, Split Generator, Live Logger, PRs & Progressive Overload

- **PRD ID:** `PRD-NUTRIAI-P3`
- **Version:** `1.0.0`
- **Status:** `PROPOSED_FOR_GATE_A`
- **Parent Spec:** [PROJECT.md](../PROJECT.md) | **Governing Blueprint:** `nutriai_os_blueprint.md` (Section 4, Module 5)
- **Prior Baselines:** [PRD_PHASE1.md](PRD_PHASE1.md), [PRD_PHASE2.md](PRD_PHASE2.md) (Phases 1 & 2 Complete & Verified)
- **Target Codebases:** `backend/` (`NestJS 11`, `Prisma 6.19.3`, `PostgreSQL`) and `web-app/` (`Next.js 16`, `React 19`, `TanStack Query v5`, `Zustand v5`, `Zod v4`)

---

## 1. Phase 3 Goals, Governing Outcomes & Scope

### 1.1 Goals & Outcome Traceability
Phase 3 transforms NutriAI OS from basic static workout session logging into a complete, mobile-first, equipment-aware Workout Engine built around structured training splits, real-time set tracking, automatic personal record detection, and transparent deterministic progressive overload:
- **`OUT-01` (Build muscle):** Structured hypertrophy splits (`Push/Pull/Legs`, `Upper/Lower`, `Full Body`, `Bro Split`, `Custom`), working-set volume tracking, and progressive overload recommendations.
- **`OUT-04` (Improve strength and fitness):** Canonical exercise library across Gym/Home/Mixed equipment, RPE-aware set logging, automatic `MAX_WEIGHT` / `ESTIMATED_1RM` / `MAX_VOLUME_SET` PR detection, and session completion tracking.
- **`OUT-05` (Maintain long-term consistency):** Fast `/workout` PWA logger with one-tap planned-day launch, non-blocking rest timer, offline-resilient mutation queue with idempotent sync, and honest zero-shame empty/insufficient-history states.

### 1.2 Target Personas
| Persona ID | Role | Primary Phase 3 Goal |
|---|---|---|
| `PER-01` | General User (`USER`, `FREE`) | Browse/filter exercises tailored to their equipment (`GYM`/`HOME`/`MIXED`), generate and activate a weekly split, run live workouts on a 390px phone with rest timer & offline resilience, view PRs and exercise history, and receive transparent overload suggestions (`FREE` core tracking per `DEC-02`). |
| `PER-02` | Pro Subscriber (`USER`, `PRO`) | Identical Phase 3 core Workout Engine baseline (`FREE`), building verified session/set/PR history that unlocks Phase 5 `PRO` AI Workout Assistant and AI Coach recommendations. |

### 1.3 Scope Boundaries

#### In-Scope (Module 5 — Workout Engine)
1. **Curated Exercise Library & Custom Exercises:** Idempotently seeded Gym + Home/Bodyweight/Band/Dumbbell catalog across `PUSH`, `PULL`, `LEGS`, `CORE`, and `CARDIO` movement patterns, plus private user-created custom exercises (`createdByUserId`).
2. **Workout Plan & Split Generator:** Deterministic split generator (`PUSH_PULL_LEGS`, `UPPER_LOWER`, `FULL_BODY`, `BRO_SPLIT`, `CUSTOM`) tailored to `UserProfile.trainingEnvironment`, `UserProfile.availableEquipment`, `UserProfile.experienceLevel`, days per week (`2..6`), and `TransformationGoal.goalType`, with active plan persistence and one-tap launch into today's session.
3. **Live Workout Logger & Non-Blocking Rest Timer (`/workout` PWA):** Start planned or quick-start custom sessions, add/replace exercises, log sets (`weight` in canonical `KG` converted from/to user's `weightUnit`, `reps`, `RPE 0–10`, completion state), non-blocking countdown rest timer (`-15s`, `+15s`, `Skip`), offline-resilient queued sync (`x-idempotency-key`), session completion with duration & clearly labeled calorie burn estimate, and user-owned session deletion.
4. **Personal Records (PRs) & Per-Exercise History:** Automatic server-side PR detection (`MAX_WEIGHT`, `ESTIMATED_1RM` via Epley formula strictly for `1–12` reps, `MAX_VOLUME_SET`) stored in `PersonalRecord`, surfaced as completion badges and in a per-exercise history drawer.
5. **Deterministic Progressive Overload Engine:** Server-side analysis of completed `WorkoutSession` + `ExerciseSet` history emitting `INCREASE_WEIGHT`, `INCREASE_REPS`, `MAINTAIN`, `REDUCE_VOLUME`, `RECOVERY_DELOAD`, or honest `INSUFFICIENT_HISTORY` (`< 2` completed sessions) with exact prior-session citations.

#### Explicit Out-of-Scope (Deferred to Phases 4–7)
- **AI Workout Assistant Conversational Chat & Dynamic AI Form/Substitution Coach** (Module 6 — deferred to Phase 5).
- **Injury Reporting, Acute Pain Triage & Daily Readiness/Soreness Check-ins** (Module 12 — deferred to Phase 4/5).
- **Wearable Workout Import / Heart-Rate Stream Sync** (Module 7 Advanced — deferred to Phase 6).
- **Admin Exercise Catalog CRUD Console** (Module 15 — deferred to Phase 7).
- **External Exercise Video/GIF Hosting or Unverified External Image URLs** (Prohibited; use deterministic local vector/icon diagram categories only).

---

## 2. Ubiquitous Language, Baseline Grounding & Epistemic Rules

### 2.1 Grounding in Existing Codebase (`backend/` & `web-app/`)
- **Existing `UserProfile` & `TransformationGoal` Inputs (`backend/prisma/schema.prisma`):**
  - `UserProfile.experienceLevel`: `BEGINNER | INTERMEDIATE | ADVANCED`
  - `UserProfile.trainingEnvironment`: `GYM | HOME | MIXED`
  - `UserProfile.availableEquipment`: `String[]` (e.g., `BODYWEIGHT`, `DUMBBELLS`, `BARBELL`, `KETTLEBELL`, `RESISTANCE_BANDS`, `PULL_UP_BAR`, `BENCH`, `CABLE_MACHINE`, `SQUAT_RACK`, `CARDIO_MACHINE`, `FULL_GYM`)
  - `UserProfile.weightUnit`: `KG | LB` (default `KG`)
  - `UserProfile.currentWeightKg`: `Float?` (used for bodyweight/MET calorie burn estimates when present)
  - `TransformationGoal.goalType`: `MUSCLE_GAIN | FAT_LOSS | LEAN_GAIN | RECOMP | GENERAL_FITNESS | STRENGTH`
- **Existing Live Endpoints Preserved 100% (`backend/src/workouts/workouts.controller.ts` & `workouts.service.ts`):**
  - `GET /api/v1/workouts/history` (supports `limit`, `offset`, `startDate`/`start`, `endDate`/`end`)
  - `GET /api/v1/workouts/daily?date=YYYY-MM-DD`
  - `GET /api/v1/workouts/goals`
  - `GET /api/v1/workouts/session/:sessionId`
  - `POST /api/v1/workouts/log` (idempotent via `x-idempotency-key`, `LOG_WORKOUT`)
  - `POST /api/v1/workouts/:sessionId/complete`
  - Existing response field aliases (`workoutId`, `workoutName`, `exercises[].sets[]`) MUST remain backward-compatible for `nutriai_os/` (Flutter) and existing Dashboard v1 (`/`) consumers.
- **Existing Schema Models (`backend/prisma/schema.prisma`):**
  - `WorkoutSession`, `Exercise`, `ExerciseSet`, `WorkoutGoal`, `PersonalRecord` are preserved and extended additively (e.g., optional `exerciseCatalogId`, `planDayId`, `caloriesEstimationMethod`, `[userId, date]` / `[userId, status, completedAt]` indexes) without breaking existing rows or queries.
- **BFF Proxy Alignment (`web-app/src/lib/server/bff.ts` & `web-app/src/app/api/v1/[...path]/route.ts`):**
  - `ALLOWED_PROXY_PREFIXES` already contains `'workouts'` and MUST add `'exercises'`.
  - `SENSITIVE_CACHE_PREFIXES` MUST include `'workouts'` and `'exercises'` (`Cache-Control: no-store, private`).

### 2.2 Canonical Weight Storage & Display Conversion Rules
1. **Canonical Storage (`KG`):** All persisted training weights (`ExerciseSet.weight`, `PersonalRecord.value` for `MAX_WEIGHT` / `ESTIMATED_1RM` / `MAX_VOLUME_SET`, and overload target weights) MUST be stored canonically in **kilograms (`kg`)**, matching `UserProfile` weight semantics.
2. **Conversion Factor:** UI converts using `1 kg = 2.20462 lb` based on `UserProfile.weightUnit` (`KG` | `LB`), rounding displayed values cleanly (`0.1` or `0.5` step as appropriate) and converting user-entered `LB` weights back to `KG` before persistence (or passing explicit optional `weightUnit` converted server-side, defaulting to `KG` for backward compatibility with `POST /api/v1/workouts/log`).
3. **Never Double-Convert:** API payloads returned from `workouts/*` remain canonical `kg` (with unit metadata) so client components apply display conversion exactly once.

### 2.3 Epistemic Honesty Guardrails (Mandatory)
1. **Estimated 1RM (Epley Formula Bounds):**
   - Formula: `estimated1RmKg = weightKg * (1 + reps / 30)` when `2 <= reps <= 12` and `weightKg > 0`; when `reps === 1` and `weightKg > 0`, `estimated1RmKg = weightKg`.
   - When `reps > 12` or `weightKg <= 0` (e.g., pure bodyweight sets without added load), **do NOT compute or fabricate an Epley 1RM** (`estimated1RmKg = null`; excluded from `ESTIMATED_1RM` PRs).
   - UI MUST display `"Estimated 1RM (Epley)"` and never present it as a tested 1-rep max.
2. **Estimated Workout Calories Burned:**
   - Calorie expenditure computed on session completion MUST use a deterministic MET-based estimate (`MET * weightKg * (durationMinutes / 60)`, using `UserProfile.currentWeightKg` or explicitly flagging a `70 kg` reference weight fallback if missing).
   - API response and UI MUST clearly label `caloriesBurned` as `"Estimated kcal burned"` (`isCalorieEstimate: true`)—never as a clinical or heart-rate-measured expenditure.
3. **Insufficient History for Progressive Overload (`< 2` Completed Sessions):**
   - Overload evaluation MUST NEVER extrapolate deltas or recommend weight increases from `0` or `1` completed session for a given exercise.
   - When fewer than `2` completed sessions containing completed working sets exist for an exercise, the engine MUST return `recommendation: "INSUFFICIENT_HISTORY"` with `sessionsAnalyzed: 0 | 1` and `"Complete at least 2 sessions of this exercise to unlock progressive overload recommendations"`.

---

## 3. Functional Requirements (`FR-P3-001` – `FR-P3-010`)

### `FR-P3-001` — Curated Exercise Library & Multi-Filter Search
- **Capability:** Provide a persistent `ExerciseCatalogItem` table seeded idempotently on startup/migration with curated Gym + Home/Bodyweight/Resistance Band/Dumbbell/Kettlebell exercises covering all 5 canonical movement patterns (`PUSH`, `PULL`, `LEGS`, `CORE`, `CARDIO`).
- **Data Contract:** Each item stores `id`, `seedKey?`, `createdByUserId?` (`null` for system items), `name`, `movementPattern` (`PUSH | PULL | LEGS | CORE | CARDIO`), `primaryMuscle`, `secondaryMuscles` (`String[]`), `equipment` (`String`, aligned with canonical equipment tokens), `difficulty` (`BEGINNER | INTERMEDIATE | ADVANCED`), `instructions` (`String[]`, ordered step-by-step form cues), `defaultSets` (`Int`, `1..10`), `defaultRepMin` (`Int`, `1..100`), `defaultRepMax` (`Int`, `1..100`), `defaultRestSeconds` (`Int`, `15..600`), `visualCategory` (`String` token mapping to safe bundled SVG/icon diagrams—zero external image URLs), and `isVerified` (`Boolean`).
- **Endpoint (`GET /api/v1/exercises/catalog`):** Supports query parameters `q` (`0..80` chars, case-insensitive match on `name` and `primaryMuscle`), `movementPattern`, `muscleGroup`, `equipment`, `difficulty`, `scope` (`ALL | SYSTEM | CUSTOM`), `limit` (`1..50`, default `20`), and `offset` (`>= 0`, default `0`). Never exposes another user's private custom exercises.

### `FR-P3-002` — Custom User Exercises
- **Capability:** Authenticated users can create, list, and delete private custom exercises scoped exclusively to `createdByUserId = currentUserId` (`isVerified = false`).
- **Endpoints:**
  - `POST /api/v1/exercises/custom` (supports `x-idempotency-key`): Validates `name` (`2..80` chars), `movementPattern`, `primaryMuscle`, `secondaryMuscles` (`0..8` items), `equipment`, `difficulty`, `instructions` (`0..10` steps, each `<= 240` chars), `defaultSets` (`1..12`), `defaultRepMin` (`1..100`), `defaultRepMax` (`>= defaultRepMin`, `<= 100`), `defaultRestSeconds` (`15..600`).
  - `DELETE /api/v1/exercises/:exerciseId` / `/api/v1/exercises/custom/:exerciseId`: Verifies `createdByUserId === currentUserId` (`404` if not found or owned by another user; `403`/`404` if attempting to delete a system catalog item).

### `FR-P3-003` — Deterministic Workout Plan & Split Generator
- **Capability:** Generate structured weekly training plans tailored to the user's `UserProfile` (`trainingEnvironment`, `availableEquipment`, `experienceLevel`), requested `splitType` (`PUSH_PULL_LEGS | UPPER_LOWER | FULL_BODY | BRO_SPLIT | CUSTOM`), `daysPerWeek` (`2..6`), and active `TransformationGoal.goalType` (calibrating target rep ranges, set volume, and rest intervals).
- **Endpoint (`POST /api/v1/workouts/plans/generate`):**
  - Supports `x-idempotency-key` (`GENERATE_WORKOUT_PLAN`).
  - Filters exercise selection strictly against the user's `availableEquipment` + `BODYWEIGHT` (if `availableEquipment` is empty or environment is `HOME` without hardware, falls back deterministically to `BODYWEIGHT` exercises rather than failing or assigning gym machines).
  - For `CUSTOM` split, accepts explicit day definitions (`dayIndex`, `dayName`, `targetMovementPatterns` or `exerciseCatalogIds`, max 6 days, max 12 exercises/day).
  - Persists `WorkoutPlan` + `WorkoutPlanDay[]` + `WorkoutPlanExercise[]` atomically inside `prisma.$transaction`, optionally activating the new plan (`activateImmediately`, default `true` while deactivating any prior active plan).

### `FR-P3-004` — Active Plan Retrieval, Activation & Planned-Day Session Launch
- **Capability:** Users can inspect their active and saved workout plans, switch active plans, and launch any planned day directly into a live `IN_PROGRESS` `WorkoutSession` (or start a custom blank session).
- **Endpoints:**
  - `GET /api/v1/workouts/plans/current`: Returns the user's currently active `WorkoutPlan` (ordered days & exercises with catalog metadata) plus summary list of user plans (`null` active plan if none generated yet—honest empty state).
  - `PATCH /api/v1/workouts/plans/:planId/activate`: Verifies `plan.userId === currentUserId` (`404` otherwise); deactivates prior active plan and sets `isActive = true` inside `prisma.$transaction`.
  - `POST /api/v1/workouts/sessions/start` (supports `x-idempotency-key`): Creates an `IN_PROGRESS` `WorkoutSession` for `date` (`YYYY-MM-DD`) either from `{ planDayId }` (pre-populating exercises and prescribed target sets/reps/rest from the plan day, plus latest prior weights if available) or `{ name, exercises? }` for a quick-start custom session.

### `FR-P3-005` — Live Workout Logger & Offline-Resilient Set Sync (`/workout` PWA)
- **Capability:** Mobile-first live workout workspace at `/workout` allowing users to:
  1. Launch today's planned day from their active split or start a custom session.
  2. Add, reorder, or replace exercises from the Exercise Library drawer (`ExerciseCatalogItem` + Custom Exercises) and inspect step-by-step form cues.
  3. Log and edit sets: `weight` (displayed/entered in user's `KG` or `LB`, stored canonically in `KG`, bounded `0..1500` kg), `reps` (`0..500`), `rpe` (`0..10`, `0.5` increments, optional), and `isCompleted` toggle.
  4. Persist live session edits to backend (`PATCH /api/v1/workouts/session/:sessionId`) and survive browser refresh without losing uncompleted sets.
  5. **Offline Queue Resilience:** When `navigator.onLine === false` or a network failure occurs during live set logging or completion, queue the mutation locally (IndexedDB / persistent storage keyed with a deterministic `x-idempotency-key`), display an explicit `"Offline — N changes queued for sync"` banner, and replay queued mutations in order upon reconnection without duplicating sets or sessions.

### `FR-P3-006` — Non-Blocking Per-Exercise Countdown Rest Timer
- **Capability:** Completing a set in an active workout triggers a non-blocking countdown Rest Timer initialized from the exercise's `defaultRestSeconds` (or user-adjusted timer preference for that exercise, `15..600s`).
- **Behavior:**
  - Uses wall-clock target timestamp (`endTimeMs`) rather than naive `setInterval` tick decrement so timer remains accurate across mobile screen lock or background tab switches.
  - Non-blocking dock/pill UI allowing full interaction with exercises, set inputs, and navigation while counting down.
  - Quick controls (`>= 44x44px` touch targets): `-15s`, `+15s`, `Pause/Resume`, and `Skip`, rendered with `tabular-nums` (`MM:SS`).
  - Optional completion audio/vibration alert (gracefully skipped if browser permissions/APIs unavailable).

### `FR-P3-007` — Session Completion, Duration & Honest Calorie Burn Estimate
- **Capability:** Complete an active `IN_PROGRESS` session via `POST /api/v1/workouts/:sessionId/complete` (preserving backward compatibility with existing Flutter callers while supporting optional body `{ durationMinutes?, notes? }`).
- **Behavior:**
  - Rejects already-completed sessions with `409 Conflict`; rejects missing/unowned sessions with `404 Not Found`.
  - Computes `duration` in minutes (`>= 1`, `<= 600`; derived from `completedAt - createdAt` or client-provided active duration bounded `1..600`).
  - Computes `caloriesBurned` via deterministic MET estimate (`MET` calibrated by movement patterns & completed set density * `bodyWeightKg` * `duration / 60`), returning `isCalorieEstimate: true` and `calorieEstimationMethod` metadata.
  - Triggers server-side PR evaluation (`FR-P3-009`) atomically inside `prisma.$transaction` and returns `{ ...session, newPersonalRecords, isCalorieEstimate, calorieEstimationMethod }`.

### `FR-P3-008` — Workout Session Deletion & PR Reconciliation
- **Capability:** Allow authenticated users to delete their own workout sessions via `DELETE /api/v1/workouts/:sessionId`.
- **Behavior:**
  - Verifies `session.userId === currentUserId` (`404` otherwise).
  - Deletes `WorkoutSession` (cascading `Exercise` and `ExerciseSet`) inside `prisma.$transaction` and reconciles any `PersonalRecord` rows for exercises present in the deleted session by recomputing the true highest `MAX_WEIGHT`, `ESTIMATED_1RM`, and `MAX_VOLUME_SET` from the user's remaining `COMPLETED` sessions (removing orphaned PRs if no remaining completed sets exist).

### `FR-P3-009` — Personal Records (PRs) & Per-Exercise History Drawer
- **Capability:** Automatically detect and persist PRs on session completion (and completed sets in `POST /api/v1/workouts/log`) and expose PR + per-exercise history endpoints for the `/workout` UI.
- **PR Types (Canonical `KG`):**
  - `MAX_WEIGHT`: Highest `weight` (`> 0` kg) with `isCompleted = true` and `reps >= 1`.
  - `ESTIMATED_1RM`: Highest Epley `weight * (1 + reps / 30)` strictly where `isCompleted = true`, `weight > 0`, and `1 <= reps <= 12` (`reps === 1` => `weight`).
  - `MAX_VOLUME_SET`: Highest single-set `weight * reps` (`weight > 0`, `reps >= 1`, `isCompleted = true`).
- **Endpoints:**
  - `GET /api/v1/workouts/prs`: Lists user's current best `PersonalRecord` entries grouped/filterable by exercise and `recordType`.
  - `GET /api/v1/workouts/exercises/history?name=...&catalogId=...`: Returns chronological completed sessions for that exercise (`limit 1..50`), per-session sets (`weight`, `reps`, `rpe`, computed `estimated1RmKg` or `null`), and exercise PR summary for the UI Exercise History drawer.

### `FR-P3-010` — Deterministic Progressive Overload Engine
- **Capability:** Expose `GET /api/v1/workouts/overload-suggestions` (supporting optional `planId` or `exerciseNames`/`catalogIds` filter) analyzing the user's completed `WorkoutSession` + `ExerciseSet` history per exercise.
- **Minimum Data Threshold:**
  - If `< 2` completed sessions with `>= 1` completed set exist for an exercise, emit `recommendation: "INSUFFICIENT_HISTORY"` with `sessionsAnalyzed: 0 | 1`, `suggestedWeightKg: null`, `suggestedReps: null`, and clear message explaining `>= 2` completed sessions are required.
- **Deterministic Classification Rules (`>= 2` Completed Sessions):**
  1. `RECOVERY_DELOAD`: `avgRpe >= 9.0` across last 2 consecutive sessions with declining reps/e1RM, OR `>= 10%` top-set e1RM drop from the prior session.
  2. `REDUCE_VOLUME`: Latest session failed prescribed `repMin` across `>= 50%` of working sets with `avgRpe >= 8.5`.
  3. `INCREASE_WEIGHT`: User hit `>= targetRepMax` across working sets in `>= 2` consecutive sessions with `avgRpe <= 8.0` (or completed all sets cleanly when RPE is omitted) -> recommends `+2.5 kg` (barbell/machine/compound) or `+1.0 kg` / `+2.0 kg` (dumbbell/isolation).
  4. `INCREASE_REPS`: User completed `>= targetRepMin` cleanly (`avgRpe <= 8.5`) below `targetRepMax` -> recommends `+1` to `+2` reps at current weight.
  5. `MAINTAIN`: Performance stable within target rep range at `RPE 8.0–9.0` or consolidating a recent load increase.
- **Transparency Contract:** Every non-empty recommendation MUST include `evidence`: exact prior session dates, sets (`weightKg`, `reps`, `rpe`), and computed `estimated1RmKg` (or `null`) that drove the decision.

---

## 4. Non-Functional Requirements (`NFR-P3-001` – `NFR-P3-006`)

| ID | Category | Measurable Requirement |
|---|---|---|
| `NFR-P3-001` | **Performance** | `GET /api/v1/exercises/catalog`, `GET /api/v1/workouts/overload-suggestions`, and `GET /api/v1/workouts/prs` P95 server latency `< 200ms` under nominal single-user/concurrent load via indexed `(userId, status, completedAt)` and `(exerciseCatalogId)` queries. |
| `NFR-P3-002` | **Mobile 390px UI & Accessibility** | Zero horizontal overflow (`scrollWidth <= clientWidth`) at `320px`, `360px`, `390px`, `430px`, `768px`, and `1280px`. All interactive buttons/set toggles/timer controls `>= 44x44px`. `font-variant-numeric: tabular-nums` enforced on rest timer, weights, reps, RPE, volume, and PR metrics. WCAG 2.2 AA contrast (`>= 4.5:1`) across Dark and Light themes; all states (`default`, `hover`, `active`, `focus-visible`, `disabled`, `loading`, `empty`, `error`) implemented. |
| `NFR-P3-003` | **Offline Queue & Idempotency** | Mutating endpoints (`POST /workouts/plans/generate`, `POST /workouts/sessions/start`, `POST /workouts/log`, `PATCH /workouts/session/:sessionId`, `POST /workouts/:sessionId/complete`, `POST /exercises/custom`) honor `x-idempotency-key` via `IdempotencyService`. `/workout` PWA queues offline mutations in persistent client storage and replays safely upon reconnect with visible sync status. |
| `NFR-P3-004` | **Canonical Units & Conversion** | Canonical `KG` stored in DB; `1 kg = 2.20462 lb` display/input conversion applied deterministically per `UserProfile.weightUnit`. Zero silent unit drift or double conversion. |
| `NFR-P3-005` | **Security & Compatibility** | Strict `JwtAuthGuard` + server-side `userId` ownership enforcement on all sessions, plans, PRs, and custom exercises (IDOR prevention). Global `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })`. `ALLOWED_PROXY_PREFIXES` includes `'exercises'`; `Cache-Control: no-store, private` applied to `'workouts'` and `'exercises'`. 100% backward compatibility with existing Phase 0/1/2 `/api/v1/workouts/*` contracts. |
| `NFR-P3-006` | **Epistemic Honesty** | Estimated 1RM strictly bounded to `1–12` reps (`Epley`), `caloriesBurned` explicitly tagged as an estimate, and `< 2` completed sessions strictly return `INSUFFICIENT_HISTORY` with zero fake overload deltas. |

---

## 5. Concrete Acceptance Criteria (`AC-P3-001` – `AC-P3-008`)

### `AC-P3-001` — Exercise Catalog Search, Equipment Filtering & Custom Exercise Isolation
- **Given** a seeded catalog of Gym and Home/Bodyweight/Band/Dumbbell exercises plus User A's private custom exercise `"Zercher Split Squat"`
- **When** User A queries `GET /api/v1/exercises/catalog?movementPattern=LEGS&equipment=DUMBBELLS` and User B queries `GET /api/v1/exercises/catalog?q=Zercher`
- **Then** User A receives matching leg dumbbell exercises (plus their custom item if matching), User B receives `0` results for User A's private custom exercise, and User B receives `404` if calling `DELETE /api/v1/exercises/custom/:userAExerciseId` (and `403` if any user attempts to delete a system catalog item).

### `AC-P3-002` — Environment- & Goal-Aware Split Generation & Activation
- **Given** a `BEGINNER` user with `trainingEnvironment: HOME`, `availableEquipment: ["DUMBBELLS", "RESISTANCE_BANDS"]`, and active goal `MUSCLE_GAIN`
- **When** they submit `POST /api/v1/workouts/plans/generate` with `splitType: "UPPER_LOWER"`, `daysPerWeek: 4`, and `x-idempotency-key`
- **Then** the backend returns `201 Created` (and replays identically on duplicate key), every generated exercise uses only `DUMBBELLS`, `RESISTANCE_BANDS`, or `BODYWEIGHT` (zero `BARBELL`/`CABLE_MACHINE` assignments), the plan is persisted as `isActive: true` (deactivating any previous plan), and `GET /api/v1/workouts/plans/current` returns the 4-day schedule.

### `AC-P3-003` — Planned-Day Launch, Live Set Logging & Canonical KG Conversion
- **Given** a user with `UserProfile.weightUnit = "LB"` and an active workout plan
- **When** they tap `"Start Today's Workout"` on `/workout` (`390x844` viewport), enter `135 lb` x `8` reps @ `RPE 8` on a set, and mark it complete
- **Then** `PATCH /api/v1/workouts/session/:sessionId` persists canonical `61.23 kg` (`round(135 / 2.20462, 2)`) in `ExerciseSet.weight`, reloading `/workout` displays `135.0 lb` (`tabular-nums`) with zero horizontal overflow (`scrollWidth <= clientWidth`), and `GET /api/v1/workouts/daily` reflects the `IN_PROGRESS` session.

### `AC-P3-004` — Non-Blocking Rest Timer Controls
- **Given** an active workout session on `/workout` where an exercise has `defaultRestSeconds: 90`
- **When** the user marks Set 1 complete
- **Then** a non-blocking countdown timer starts at `01:30`, the user can still type into Set 2's weight/reps inputs while the timer runs, tapping `+15s` / `-15s` adjusts remaining time accurately, and tapping `Skip` dismisses the active timer without blocking session completion.

### `AC-P3-005` — Offline-Resilient Queue & Idempotent Sync
- **Given** an active workout session in `/workout` when the device goes offline (`navigator.onLine = false` or network disconnect)
- **When** the user logs/completes a set and triggers session completion
- **Then** the UI displays an honest `"Offline — queued for sync"` indicator without crashing or discarding edits, and upon network restoration replays the queued mutations with their stored `x-idempotency-key` headers so PostgreSQL contains exactly one completed session with all logged sets.

### `AC-P3-006` — Session Completion, Calorie Estimate Labeling & Automatic PR Detection
- **Given** an `IN_PROGRESS` session containing Set A (`80 kg x 5` reps, `isCompleted: true`), Set B (`60 kg x 15` reps, `isCompleted: true`), and Set C (`90 kg x 1` rep, `isCompleted: false`)
- **When** `POST /api/v1/workouts/:sessionId/complete` executes
- **Then** status transitions to `COMPLETED`, `caloriesBurned` is returned with `isCalorieEstimate: true` and UI label `"Estimated kcal burned"`, `MAX_WEIGHT` PR records `80 kg`, `ESTIMATED_1RM` PR computes `80 * (1 + 5/30) = 93.33 kg` (Set B `15` reps is excluded from Epley 1RM and Set C `isCompleted: false` is excluded from all PRs), and repeating `POST /:sessionId/complete` returns `409 Conflict`.

### `AC-P3-007` — Session Deletion & PR Reconciliation
- **Given** User A has two completed sessions (`Session 1`: Bench `70 kg x 5`, `Session 2`: Bench `80 kg x 5` setting `MAX_WEIGHT = 80 kg`)
- **When** User A calls `DELETE /api/v1/workouts/:session2Id`
- **Then** `Session 2` and its sets are deleted, `PersonalRecord` for Bench `MAX_WEIGHT` reconciles back to `70 kg` from `Session 1` (not stuck at `80 kg`), and User B calling `DELETE /api/v1/workouts/:session1Id` receives `404 Not Found`.

### `AC-P3-008` — Honest Progressive Overload Engine (`< 2` Sessions vs. `>= 2` Sessions)
- **Given** Exercise X has `1` completed session and Exercise Y (`Barbell Bench Press`) has `2` consecutive completed sessions hitting top target reps (`80 kg x 10, 10, 10` @ `RPE 7.5` and `80 kg x 10, 10, 10` @ `RPE 7.5`)
- **When** `GET /api/v1/workouts/overload-suggestions` runs
- **Then** Exercise X returns `recommendation: "INSUFFICIENT_HISTORY"` (`sessionsAnalyzed: 1`, `suggestedWeightKg: null`, zero fabricated deltas) and Exercise Y returns `recommendation: "INCREASE_WEIGHT"` (`+2.5 kg` -> `82.5 kg`) citing both exact prior session dates, weights, reps, and RPE values in `evidence`.

---

## 6. MoSCoW Prioritization & Traceability Matrix

### 6.1 MoSCoW Matrix
| Priority | Requirement IDs | Rationale |
|---|---|---|
| **MUST** | `FR-P3-001`–`FR-P3-010`, `NFR-P3-001`–`NFR-P3-006` | Core Module 5 Workout Engine parity: catalog, splits, live logger, rest timer, offline queue, canonical KG storage, PRs, deletion + reconciliation, deterministic overload engine, and backward compatibility. |
| **SHOULD** | Pre-fill previous session working weights inside planned-day session launch (`FR-P3-004`) | High UX acceleration on mobile gym floor (`OUT-05`) while optional if no prior session exists. |
| **COULD** | Superset/circuit visual grouping badges on custom sessions | Nice-to-have UI enhancement without altering core set schema. |
| **WON'T (Phase 3)** | AI Workout Assistant chat (`M6`), Injury/Soreness reporting (`M12`), Wearable HR sync (`M7`), Admin Exercise CRUD (`M15`) | Explicitly scoped to Phases 4–7 per `PROJECT.md`. |

### 6.2 Outcome & Acceptance Traceability
| Requirement | Governing Outcomes | Acceptance Criteria |
|---|---|---|
| `FR-P3-001`, `FR-P3-002` | `OUT-01`, `OUT-04`, `OUT-05` | `AC-P3-001` |
| `FR-P3-003`, `FR-P3-004` | `OUT-01`, `OUT-04`, `OUT-05` | `AC-P3-002`, `AC-P3-003` |
| `FR-P3-005`, `FR-P3-006` | `OUT-01`, `OUT-04`, `OUT-05` | `AC-P3-003`, `AC-P3-004`, `AC-P3-005` |
| `FR-P3-007`, `FR-P3-008`, `FR-P3-009` | `OUT-01`, `OUT-04` | `AC-P3-006`, `AC-P3-007` |
| `FR-P3-010` | `OUT-01`, `OUT-04`, `OUT-05` | `AC-P3-008` |
