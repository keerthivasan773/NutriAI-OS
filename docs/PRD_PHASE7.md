# PRD — Phase 7: Admin Console (`M15`), Account Data Export & Deletion (`M14`), and Production Hardening

- **PRD ID:** `PRD-NUTRIAI-P7`
- **Version:** `1.0.0`
- **Status:** `APPROVED_GATE_A`
- **Parent Spec:** [PROJECT.md](../PROJECT.md) | **Modules Covered:** `M15` (Admin & Platform Management), `M14` (Self-Service Privacy Export & Account Deletion), Cross-Platform Production Hardening
- **Prior Baselines:** `PRD_PHASE1.md`..`PRD_PHASE6.md` (Phases 0–6 Complete & Verified)
- **Target Codebases:** `backend/` (`NestJS 11`, `Prisma 6.19.3`, `PostgreSQL`) and `web-app/` (`Next.js 16`, `React 19`, `TanStack Query v5`, `Zod v4`)

---

## 1. Goals, Personas & Scope Boundaries

### 1.1 Outcome Alignment (`DEC-01`–`DEC-05`)
Phase 7 delivers operational governance (`M15`), GDPR-aligned account portability/deletion (`M14`), and production hardening across observability, test determinism, and access control:
- **`PER-03` Platform Admin (`role: ADMIN`):** Monitor aggregate system health, database readiness, and `AiUsageLog` spend (`FREE` vs `PRO` breakdown by feature), curate global/community Food & Exercise catalogs (verify/promote custom items, edit nutrition/biomechanics metadata, remove invalid entries), manage user `planTier`, `role`, or soft-deletion status, and inspect immutable `AdminAuditLog` records.
- **`PER-01` / `PER-02` Account Holders (`USER`, `FREE` / `PRO`):** Export a sanitized portable JSON archive of personal transformation data (`GET /api/v1/users/me/export`) and permanently soft-delete their own account with password re-authentication (`DELETE /api/v1/users/me`), revoking all refresh tokens, push subscriptions, and wearable credentials immediately.

### 1.2 In-Scope (Phase 7)
1. **Admin Governance API (`AdminModule` — `/api/v1/admin/*`):**
   - Strictly protected by `@UseGuards(JwtAuthGuard, RolesGuard, UserThrottlerGuard)` + `@Roles(UserRole.ADMIN)`. Unauthenticated callers receive `401 Unauthorized`; standard `USER` accounts receive `403 Forbidden`.
   - Zero self-promotion endpoints exist: admin promotion requires an existing `ADMIN` account (`PATCH /api/v1/admin/users/:id`) or controlled server-side DB bootstrap.
   - `GET /api/v1/admin/overview`: Platform KPIs + DB readiness (`totalUsers`, `activeUsers`, `deletedUsers`, `proUsers`, `adminUsers`, `globalFoodsCount`, `customFoodsCount`, `globalExercisesCount`, `aiRequests24h`, `aiCost30dUsd`, `wearableSyncs7d`).
   - `GET /api/v1/admin/users` & `PATCH /api/v1/admin/users/:id`: Paginated search/filter (`q`, `role`, `planTier`, `includeDeleted`), update `planTier` (`FREE`/`PRO`), `role` (`USER`/`ADMIN`), or `isDeleted` (soft-delete/restore), strictly blocking self-demotion/self-deletion (`400 SELF_MODIFICATION_FORBIDDEN`), revoking active `RefreshToken` & deactivating `PushSubscription` rows upon soft-deletion, and logging every action to `AdminAuditLog`.
   - `GET/POST/PATCH/DELETE /api/v1/admin/foods`: Curate `FoodCatalogItem` (search global + custom entries, create curated global food, promote/verify user custom items to global catalog `createdByUserId = null, isVerified = true`, edit macros/allergens/barcodes, or delete).
   - `GET/POST/PATCH/DELETE /api/v1/admin/exercises`: Curate `ExerciseCatalogItem` (search global + custom exercises, create curated global exercise, verify/promote, edit primary/secondary muscles & equipment, or delete).
   - `GET /api/v1/admin/ai-usage`: 7d/30d aggregate cost, requests, and token breakdown by `featureType` (`MEAL_VISION`, `VOICE_PARSE`, `COACH_CHAT`, `MEAL_PLAN`, `WORKOUT_ASSIST`, etc.) and masked top users (zero chat prompt/response text exposed).
   - `GET /api/v1/admin/audit-logs`: Paginated immutable ledger of admin mutations.
2. **Self-Service Account Export & Deletion (`UsersModule` — `M14`):**
   - `GET /api/v1/users/me/export`: Returns a structured, sanitized JSON export containing profile, goals, body measurements, nutrition meals/water logs, workouts, daily activity/cardio, habits, recovery check-ins, and redacted wearable/notification summaries — excluding `passwordHash`, `RefreshToken`, `PushSubscription.p256dh`/`auth`, `WearableConnection.accessTokenEnc`, and private server storage paths.
   - `DELETE /api/v1/users/me`: Requires `{ currentPassword }` verified via `bcrypt.compare`; atomically sets `deletedAt = now()`, revokes all active `RefreshToken` rows, deactivates all `PushSubscription` rows, deletes `WearableConnection` encrypted tokens, and triggers browser cookie clearing via `/api/auth/logout`.
3. **Production Hardening:**
   - Sanitizing `x-request-id` header via `RequestCorrelationMiddleware` (`8..64` alphanumeric/dash/underscore chars or fresh UUID fallback) + structured HTTP error logging cleanly masking internals.
   - Preserving optional domain error codes (`domainCode`) inside `HttpExceptionFilter` alongside standard HTTP status error codes.
   - Updating `app.controller.spec.ts` with proper `PrismaService` mock so **100%** of backend unit test suites execute and pass cleanly (`30/30` suites).
   - Adding `'admin'` to Next.js BFF `ALLOWED_PROXY_PREFIXES` (`bff.ts`) & `SENSITIVE_CACHE_PREFIXES` (`route.ts`) with `Cache-Control: no-store, private`.
4. **Admin Console PWA UI (`/admin`) & Settings Privacy Controls (`/settings`):**
   - Conditional `Admin` navigation link rendered strictly when `authenticated && user?.role === 'ADMIN'`.
   - `/admin` (`AdminConsole`): fail-closed non-admin notice + 4 tabs (**Overview**, **Users**, **Catalog Curation**, **AI & Audit Logs**) meeting dark/light token, `tabular-nums`, `>= 44x44px` touch target, and `<label>` accessibility standards.
   - `/settings` General tab: **"Privacy & Account Data"** card with **Export My Data (JSON)** download trigger and password-confirmed **Delete My Account** modal.

### 1.3 Out-of-Scope
- Modifying legacy Flutter code (`nutriai_os/`).
- Payment gateway webhook checkout flows (manual `FREE`/`PRO` tier toggling via Admin Console satisfies Phase 7 subscription governance).

---

## 2. Functional Requirements (`FR-P7-001` – `FR-P7-008`)

- **`FR-P7-001` — Strictly RBAC-Protected Admin Endpoints:** Every route under `/api/v1/admin/*` MUST require valid JWT (`401` otherwise) and `UserRole.ADMIN` (`403` for `USER`).
- **`FR-P7-002` — Overview & AI Cost Telemetry:** `GET /api/v1/admin/overview` and `GET /api/v1/admin/ai-usage` return live aggregate DB metrics, per-feature token/USD cost summaries, and DB readiness without exposing private user messages, prompt bodies, or biometric health PII.
- **`FR-P7-003` — User Governance & Self-Lock Prevention:** `PATCH /api/v1/admin/users/:id` supports updating `planTier`, `role`, and `isDeleted`, MUST reject attempts by the caller to modify their own `role` or `isDeleted` (`400`), MUST revoke active refresh tokens upon soft deletion, and MUST emit an `AdminAuditLog` record inside the same database operation.
- **`FR-P7-004` — Food & Exercise Curation:** Admins can list, verify/promote custom entries (`createdByUserId = null, isVerified = true`), create curated global entries, edit metadata, or delete entries across `/api/v1/admin/foods` and `/api/v1/admin/exercises`, logging each mutation to `AdminAuditLog`.
- **`FR-P7-005` — Immutable Audit Log Viewer:** `GET /api/v1/admin/audit-logs` returns chronological `AdminAuditLog` entries with target filtering and strict pagination (`limit <= 100`).
- **`FR-P7-006` — Sanitized GDPR JSON Export (`GET /api/v1/users/me/export`):** Exports authenticated user's own records cleanly while strictly omitting `passwordHash`, `RefreshToken`, `p256dh`, `auth`, `accessTokenEnc`, and private storage keys.
- **`FR-P7-007` — Password-Confirmed Soft Account Deletion (`DELETE /api/v1/users/me`):** Rejects wrong password (`401`/`403`), sets `deletedAt = now()`, revokes refresh tokens & push subscriptions, purges wearable encrypted tokens, and blocks all subsequent JWT/login/refresh requests.
- **`FR-P7-008` — `/admin` UI & `/settings` Privacy UI:** Mobile-responsive (`390x844` zero overflow) `/admin` console and `/settings` Data Export & Account Deletion controls integrated cleanly behind Next.js BFF proxy.

---

## 3. Non-Functional Requirements (`NFR-P7-001` – `NFR-P7-004`)

| ID | Category | Requirement |
|---|---|---|
| `NFR-P7-001` | **Zero Escalation & Access Control** | `401` unauthenticated, `403` non-admin `USER` across all `/api/v1/admin/*` routes verified in E2E; `JwtStrategy` re-validates live DB `role` and `deletedAt` on every request. |
| `NFR-P7-002` | **Privacy & Redaction** | Zero plaintext passwords, token hashes, push keys, wearable OAuth tokens, or private chat transcripts in `/admin/*`, `/users/me/export`, audit logs, or `localStorage`. |
| `NFR-P7-003` | **Observability & Build Parity** | `x-request-id` correlation header validated (`<= 64` chars) on all backend HTTP responses; `nest build`, **100% of backend unit suites (`30/30`+)**, Phase 1–7 E2E suites, Vitest, ESLint, `tsc --noEmit`, and `next build` pass cleanly. |
| `NFR-P7-004` | **Anti-Slop Mobile UX** | `390x844` zero horizontal overflow, `>= 44x44px` touch targets, `tabular-nums`, semantic tokens only, explicit loading/error/empty states. |

---

## 4. Acceptance Criteria (`AC-P7-001` – `AC-P7-006`)

1. **`AC-P7-001` — Admin RBAC Enforcement & Self-Modification Lock:** Non-admin `USER` receives `403` on `/api/v1/admin/overview`, `/users`, `/foods`, `/exercises`, `/ai-usage`, and `/audit-logs`; `ADMIN` receives `200`; `ADMIN` attempting to demote or delete themselves receives `400`.
2. **`AC-P7-002` — User Governance & Audit Trail:** `ADMIN` upgrading a user to `PRO` or soft-deleting them updates DB state cleanly, revokes deleted user refresh tokens, and appends a verifiable `AdminAuditLog` row visible in `/api/v1/admin/audit-logs`.
3. **`AC-P7-003` — Catalog Curation & Promotion:** `ADMIN` promotes/verifies a custom food or exercise to verified global catalog (`createdByUserId = null, isVerified = true`) and logs `FOOD_VERIFIED` / `EXERCISE_VERIFIED` in `AdminAuditLog`.
4. **`AC-P7-004` — Sanitized Self-Service Data Export:** Authenticated user calling `GET /api/v1/users/me/export` receives JSON containing profile/meals/workouts/activity with zero `passwordHash`, `p256dh`, `auth`, or `accessTokenEnc` keys.
5. **`AC-P7-005` — Password-Confirmed Soft Account Deletion:** `DELETE /api/v1/users/me` with wrong password returns `401`/`403`; with correct password sets `deletedAt`, revokes tokens, and subsequent calls using previously valid access/refresh tokens return `401`.
6. **`AC-P7-006` — Live Mobile `/admin` & `/settings` Privacy Flows:** Authenticated `ADMIN` accesses `/admin` at `390x844` with overview metrics, user tier toggle, catalog curation, and audit log tabs; `/settings` Export & Delete controls operate via BFF cleanly with `0` console errors and `0px` horizontal overflow.
