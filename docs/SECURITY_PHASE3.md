# NutriAI OS — Phase 3 Security Architecture, STRIDE Threat Model & Hardening Specification

**Scope:** Phase 3 Workout Engine (Module 5) — Exercise Catalog (`ExerciseCatalogItem`), Workout Plans (`WorkoutPlan`), Workout Sessions (`WorkoutSession`, `Exercise`, `ExerciseSet`), Personal Records (`PersonalRecord`), Progressive Overload & Plan Generation, and `web-app/` BFF Proxy Expansion  
**Baseline:** OpenClone 19-Point SaaS Security Baseline, STRIDE Threat Modeling & Phase 1/2 Security Continuity (`docs/SECURITY_PHASE1.md`, `docs/SECURITY_PHASE2.md`)

---

## 1. Phase 3 STRIDE Threat Model & Baseline Audit

### 1.1 Assets in Scope
1. **Exercise Catalog (`ExerciseCatalogItem`):**
   - **Global Seeded Exercises (`createdByUserId === null`):** Shared read-only reference exercise definitions (movement pattern, muscle group, equipment, cues). Integrity-critical; mutable only by `ADMIN`.
   - **User Custom Exercises (`createdByUserId === userId`):** Private user-authored exercise definitions scoped strictly to owner.
2. **Workout Plans (`WorkoutPlan`) & Progression Templates:** User-owned training splits, scheduled exercises, target sets/reps/loads, and overload recommendations.
3. **Workout Sessions (`WorkoutSession`, `Exercise`, `ExerciseSet`) & Goals (`WorkoutGoal`):** Time-stamped training logs, per-set reps/weight/RPE, duration, and rough calorie-burn estimates.
4. **Personal Records (`PersonalRecord`):** Derived 1RM / max-weight / max-volume milestones tied to `userId` and completed sessions. Integrity-sensitive against duplicate writes on retries.
5. **Overload & Plan Safety Engine (Epistemic & Physical Safety-Critical):** Automated progression and plan generation conditioned on `UserProfile` training level (e.g., `BEGINNER`) and verified completed session history.
6. **`web-app/` BFF Proxy (`web-app/src/lib/server/bff.ts` & `web-app/src/app/api/v1/[...path]/route.ts`):** Cookie-authenticated proxy forwarding `/api/v1/workouts/*` and `/api/v1/exercises/*` to NestJS.

### 1.2 Pre-Phase-3 Codebase Audit Findings (To Remediate in Phase 3 Gate B/C)
1. **BFF Prefix Blocking (`/api/v1/exercises/*`):** `ALLOWED_PROXY_PREFIXES` in `web-app/src/lib/server/bff.ts` currently permits `'auth'`, `'users'`, `'nutrition'`, `'workouts'`, `'ai'`, and `'foods'`. Requests to `/api/v1/exercises/*` are rejected with `403 FORBIDDEN_PROXY_PATH` until `'exercises'` is added.
2. **BFF Sensitive Cache Headers Scope:** `SENSITIVE_CACHE_PREFIXES` in `web-app/src/app/api/v1/[...path]/route.ts` covers `'users'`, `'nutrition'`, and `'foods'`, leaving `/api/v1/workouts/*` and `/api/v1/exercises/*` without `Cache-Control: no-store, private` and `Pragma: no-cache`.
3. **Missing `ParseUUIDPipe` on Workout Params:** `WorkoutsController.getSession` and `WorkoutsController.completeWorkout` in `backend/src/workouts/workouts.controller.ts` accept `@Param('sessionId')` without `ParseUUIDPipe`, allowing malformed non-UUID identifiers to reach Prisma queries.
4. **DTO Bounds & `NaN`/`Infinity` Gaps (`backend/src/workouts/dto/workout.dto.ts`):** `CreateExerciseSetDto` and `LogWorkoutDto` lack `{ allowNaN: false, allowInfinity: false }` on `weight`, `rpe`, and `caloriesBurned`; lack upper bounds on `reps` (`0..500`), `weight` (`0..1500`), and `duration` (`1..600`); and lack array size limits (`exercises.length <= 40`, `sets.length <= 30`) and string `@MaxLength`.
5. **Non-Transactional Completion & Idempotency Gaps:** `WorkoutsService.completeWorkout` performs a non-transactional `findUnique` followed by `update` and lacks `x-idempotency-key` handling on `POST /api/v1/workouts/:sessionId/complete`. `POST /api/v1/workouts/log` and session completion must run PR detection/upserts and status transitions inside `prisma.$transaction(...)` with locking/idempotency so double-taps and offline flush retries cannot create duplicate `PersonalRecord` rows.

### 1.3 STRIDE Threat Matrix

| Category | Asset / Component | Threat Scenario | Likelihood / Impact | Required Mitigation & Control |
|---|---|---|---|---|
| **Spoofing (S)** | Exercises & Workouts APIs / BFF | Forged, expired, or missing JWT on `/api/v1/exercises/*` or `/api/v1/workouts/*`; client injecting spoofed `userId` or `createdByUserId` in body/query. | High / Critical | Enforce `@UseGuards(JwtAuthGuard)` at class level on all Exercises & Workouts controllers; derive `userId` strictly from `@CurrentUser('id')`; strip/reject `userId` & `createdByUserId` via global `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true })`. |
| **Tampering (T)** | `LogWorkoutDto`, `ExerciseCatalogItem`, `WorkoutPlan`, `PersonalRecord` | `NaN`/`Infinity` or negative/extreme `weight`, `reps`, `rpe`, `duration`; extra whitelisted-bypass fields; double-tap or offline queue retry on `POST /workouts/log` or `POST /:sessionId/complete` duplicating `PersonalRecord` rows; `USER` mutating global exercises (`createdByUserId: null`). | High / High | Reject `NaN`/`Infinity` and enforce `rpe` `0..10`, `reps` `0..500`, `weight` `0..1500`, `duration` `1..600`; enforce `x-idempotency-key` + `prisma.$transaction(...)` row locking on `POST /workouts/log` and `POST /:sessionId/complete`; restrict `createdByUserId: null` mutations to `@Roles('ADMIN')`. |
| **Repudiation (R)** | Workout Logging, Session Completion, Plan & Custom Exercise Edits | Unattributed deletion/mutation of workout plans, sessions, or custom exercises; conflicting idempotency replay attempts. | Medium / Medium | Structured audit logging (`userId`, `action`, `resourceId`, `outcome`) without raw health PII; `409 Conflict` when `x-idempotency-key` is reused with a mismatched payload hash. |
| **Information Disclosure (I)** | `WorkoutSession`, `WorkoutPlan`, `ExerciseCatalogItem`, `PersonalRecord`, BFF Cache | BOLA/IDOR reading or mutating another user's `WorkoutSession`, `WorkoutPlan`, private `ExerciseCatalogItem` (`createdByUserId`), or `PersonalRecord`; shared browser/proxy caching of private workout data; raw Prisma error leakage. | High / Critical | Scope all private queries and mutations strictly by `userId` (`OR: [{ createdByUserId: null }, { createdByUserId: userId }]` on catalog reads); validate `sessionId`, `planId`, `id` with `ParseUUIDPipe`; set `Cache-Control: no-store, private` in BFF for `workouts` & `exercises`; mask DB errors via `HttpExceptionFilter`. |
| **Denial of Service (D)** | `/exercises/catalog`, `/workouts/log`, BFF Proxy | Payload bloat DoS via huge `exercises` (`>40`) or `sets` (`>30`) arrays; unbounded catalog search `q > 80` or `limit > 50`; path traversal (`../`, `%2e`) or CSRF on BFF routes. | High / High | Enforce `@ArrayMaxSize(40)` on `exercises`, `@ArrayMaxSize(30)` on `sets`, `q <= 80`, `limit <= 50` on `/exercises/catalog`; enforce `validateProxyPath` traversal checks, `validateCsrfOrigin`, and `ThrottlerGuard`. |
| **Elevation of Privilege / Safety (E)** | Global Exercise Catalog, Overload & Plan Engines | Regular `USER` editing/deleting global seeded `ExerciseCatalogItem` (`createdByUserId: null`); overload/plan engine emitting dangerous volume spikes for `BEGINNER` profiles or fabricating PR/history statistics when `< 2` completed sessions exist; presenting rough calorie burn numbers as clinical measurements. | High / Critical (Safety) | Reject non-owned/global `ExerciseCatalogItem` mutations with `403`/`404`; cap progression/volume for `BEGINNER` profiles; return explicit insufficient-data state (`< 2` completed sessions) with zero fabricated PR/trend stats; tag calorie burn figures explicitly as rough estimates. |

---

## 2. Backend Hardening Requirements (NestJS + Prisma)

### 2.1 AuthN, Tenant Isolation, BOLA/IDOR & Catalog RBAC
- **Class-Level Auth Guard:** Every route under `/api/v1/exercises/*` and `/api/v1/workouts/*` MUST enforce `@UseGuards(JwtAuthGuard)` and derive `userId` strictly from `@CurrentUser('id')`.
- **UUID Parameter Validation:** Enforce `ParseUUIDPipe` on all route parameters (`:sessionId`, `:planId`, `:id`) so malformed IDs fail fast with `400 Bad Request`.
- **Strict Ownership Scoping:** `WorkoutSession`, `WorkoutPlan`, `WorkoutGoal`, and `PersonalRecord` queries/mutations MUST filter by `userId`. Cross-user access returns `403`/`404` without leaking record existence.
- **Exercise Catalog Isolation (`createdByUserId`):**
  - Reads/searches filter `OR: [{ createdByUserId: null }, { createdByUserId: userId }]`.
  - Regular `USER` mutations (`PATCH`/`PUT`/`DELETE`) on global seeded rows (`createdByUserId: null`) or another user's custom exercise MUST be rejected (`403 Forbidden` / `404 Not Found`); global catalog mutations require `@Roles('ADMIN')` via `RolesGuard`.

### 2.2 Mass Assignment, Numeric Bounds & DoS Controls
- **Global `ValidationPipe`:** Preserve `new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })` in `backend/src/main.ts` to block mass assignment (`userId`, `createdByUserId`, `status`, `role`).
- **Strict Numeric Validation:** Reject `NaN`, `Infinity`, and out-of-range values across workout DTOs (`@IsNumber({ allowNaN: false, allowInfinity: false })` / `@IsInt()`):
  - `rpe`: `0 <= rpe <= 10`
  - `reps`: `0 <= reps <= 500`
  - `weight`: `0 <= weight <= 1500`
  - `duration`: `1 <= duration <= 600` (minutes)
  - `caloriesBurned`: finite `>= 0` within bounded ceiling (`<= 5000`)
- **Payload & Query Bounds:**
  - `exercises.length <= 40` (`@ArrayMaxSize(40)`)
  - `sets.length <= 30` (`@ArrayMaxSize(30)`)
  - `/api/v1/exercises/catalog`: search query `q.length <= 80`, pagination `limit <= 50`, Prisma parameterized queries only.

### 2.3 Transactional Idempotency & PR Integrity
- `POST /api/v1/workouts/log` and `POST /api/v1/workouts/:sessionId/complete` MUST support `x-idempotency-key` and execute inside `prisma.$transaction(...)` with atomic status checks (`status: { not: 'COMPLETED' }`) so concurrent double-taps or offline queue flush retries cannot duplicate `WorkoutSession` completions or `PersonalRecord` rows.
- Reusing an `x-idempotency-key` with a different request payload MUST return `409 Conflict`.

### 2.4 Epistemic & Training Safety Guardrails
- **Beginner Progression Safety:** Plan generation and progressive overload engines MUST inspect `UserProfile` training experience server-side and never emit extreme set/volume spikes for `BEGINNER` profiles.
- **Honest History & PR Telemetry:** Never fabricate PR projections, strength trends, or consistency stats when `< 2` completed sessions exist; return an explicit insufficient-data indicator (`hasSufficientData: false` / `insufficientData: true`).
- **Calorie Burn Disclosure:** Workout `caloriesBurned` outputs MUST be tagged/treated as rough estimates (`calorieBurnIsEstimate: true` / UI disclaimer), never clinical metabolic measurements.

---

## 3. Frontend & BFF Hardening Requirements (`web-app/`)

1. **BFF Allowlist Expansion (`web-app/src/lib/server/bff.ts`):** Update `ALLOWED_PROXY_PREFIXES` to `new Set(['auth', 'users', 'nutrition', 'workouts', 'ai', 'foods', 'exercises'])` while keeping `validateProxyPath` (blocking `..`, `%2e`, `%2f`, `%5c`, `\`, `\0`), `validateCsrfOrigin` (`sec-fetch-site`, `Origin`/`Referer` host checks on `POST`/`PUT`/`PATCH`/`DELETE`), and single-flight refresh locking intact.
2. **Sensitive Response Cache Prevention (`web-app/src/app/api/v1/[...path]/route.ts`):** Update `SENSITIVE_CACHE_PREFIXES` to include `'workouts'` and `'exercises'` alongside `'users'`, `'nutrition'`, and `'foods'` so all responses carry `Cache-Control: no-store, private` and `Pragma: no-cache`.
3. **Client Safety UX:** Forward `x-idempotency-key` on workout log/complete mutations, render `< 2` completed sessions analytics as an insufficient-data state with zero fake PR/trend metrics, and clearly label workout calorie burn values as rough estimates.

---

## 4. Mandatory Phase 3 Gate B/C Security Checklist (`G3-1` .. `G3-8`)

| Gate ID | Verification Requirement | Status |
|---|---|---|
| **G3-1** | Unauthenticated `/api/v1/exercises/*` & `/api/v1/workouts/*` -> `401`; every route enforces `@UseGuards(JwtAuthGuard)` & `@CurrentUser('id')`; BFF permits `exercises` & `workouts`, blocks traversal (`..`/`%2e`) -> `400`, blocks non-allowlisted prefix -> `403`, blocks cross-origin CSRF mutations -> `403`. | `[x]` |
| **G3-2** | BOLA/IDOR isolation verified across `WorkoutSession`, `WorkoutPlan`, private `ExerciseCatalogItem` (`createdByUserId`), and `PersonalRecord` (`403`/`404`); `ParseUUIDPipe` rejects malformed `:sessionId`, `:planId`, and `:id` params (`400`). | `[x]` |
| **G3-3** | Global seeded exercises (`createdByUserId: null`) reject `USER` mutations (`403`/`404`); only `@Roles('ADMIN')` may mutate global catalog items. | `[x]` |
| **G3-4** | Global `ValidationPipe` (`whitelist: true, forbidNonWhitelisted: true`) rejects mass-assignment fields (`userId`, `createdByUserId`); `NaN`, `Infinity`, negatives, and out-of-bounds `rpe` (`0..10`), `reps` (`0..500`), `weight` (`0..1500`), `duration` (`1..600`) return `400 Bad Request`. | `[x]` |
| **G3-5** | Payload & search DoS bounds enforced: `exercises.length <= 40`, `sets.length <= 30`, `/exercises/catalog` `q <= 80` and `limit <= 50` (`400` on excess), with Prisma parameterized search queries. | `[x]` |
| **G3-6** | `POST /api/v1/workouts/log`, `PATCH /api/v1/workouts/session/:sessionId`, and `POST /api/v1/workouts/:sessionId/complete` honor `x-idempotency-key` inside `$transaction` locking so concurrent double-taps/offline flush retries never duplicate `PersonalRecord` rows; mismatched key reuse returns `409 Conflict`. | `[x]` |
| **G3-7** | Overload & plan engines cap volume progression safely for `BEGINNER` profiles (`<= 12` sets/session & `<= 2.5 kg` overload step), return insufficient-data state without fabricating PR/history stats when `< 2` completed sessions exist, and explicitly tag calorie burn figures as rough estimates. | `[x]` |
| **G3-8** | BFF `/workouts/*` & `/exercises/*` responses carry `Cache-Control: no-store, private` (`Pragma: no-cache`); DB errors masked via `HttpExceptionFilter`. | `[x]` |

> **Verification Evidence:** Verified post-remediation via `backend/` unit suites (`20/20` suites, `108/108` tests), live PostgreSQL Supertest E2E suites (`3/3` suites, `17/17` tests across Phases 1–3), `web-app/` Vitest (`9/9` files, `38/38` tests including `bff.test.ts` & `workout-page.test.tsx`), secret/anti-slop scan (`0` hits), and live `390x844` mobile browser E2E walkthrough on `/workout`.
