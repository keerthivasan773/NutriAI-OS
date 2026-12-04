# NutriAI OS — Phase 7 System Architecture Specification (`M15` Admin Console, `M14` Privacy Export/Delete & Production Hardening)

**Document ID:** `ARCH-NUTRIAI-PHASE7-001`  
**Status:** Approved Gate A Specification  
**Topology:** Modular Monolith (`NestJS 11 + Prisma 6.19.3 + PostgreSQL` serving `Next.js 16.4.6` BFF PWA)  
**Compatibility:** Strictly additive over Phases 0–6 (`docs/ARCHITECTURE_PHASE1.md`..`docs/ARCHITECTURE_PHASE6.md`). Legacy `nutriai_os/` remains untouched.

---

## 1. Architectural Decisions (`ADR-024` – `ADR-027`)

- **`ADR-024` — DB-Backed RBAC & Immutable Admin Audit Ledger:**
  - `JwtStrategy.validate` already loads fresh `{ id, email, role, planTier, deletedAt }` from PostgreSQL on every request, ensuring admin promotions/revocations and account deletions take effect immediately.
  - `AdminController` enforces `@UseGuards(JwtAuthGuard, RolesGuard, UserThrottlerGuard)` and `@Roles(UserRole.ADMIN)` at the controller class level so no handler can accidentally bypass authorization.
  - Every mutating admin action writes an immutable `AdminAuditLog` entry inside the same transaction or immediately adjacent to the mutation, storing sanitized metadata (never plaintext credentials or PII dumps).
- **`ADR-025` — Password-Confirmed Account Soft-Deletion & Redacted Export (`M14`):**
  - `GET /api/v1/users/me/export` queries user-owned records using explicit allowlist projections, excluding `passwordHash`, `RefreshToken`, `PushSubscription.p256dh`/`auth`, `WearableConnection.accessTokenEnc`, and private file storage keys.
  - `DELETE /api/v1/users/me` validates `currentPassword` against `user.passwordHash` via `bcrypt.compare` before atomically marking `user.deletedAt = new Date()`, setting `RefreshToken.revokedAt = now()`, setting `PushSubscription.isActive = false, revokedAt = now()`, and clearing `WearableConnection.accessTokenEnc = null`.
- **`ADR-026` — Catalog Verification & Promotion Pipeline:**
  - `AdminService` exposes dedicated endpoints to inspect global and community custom `FoodCatalogItem` and `ExerciseCatalogItem` records, promote custom entries (`createdByUserId: null, isVerified: true`), edit nutritional/biomechanical metadata with canonical bounds, or remove problematic items while preserving existing logged meals/sessions via `onDelete: SetNull` relations.
- **`ADR-027` — Production Correlation Hygiene & Error Code Continuity:**
  - `RequestCorrelationMiddleware` reads incoming `x-request-id` only if matching `/^[A-Za-z0-9_-]{8,64}$/` (otherwise generates a fresh `randomUUID()`), sets `res.setHeader('x-request-id', requestId)` and attaches `req.requestId` cleanly.
  - `HttpExceptionFilter` preserves structured `domainCode` (`resObj.code`) alongside `error.code` and attaches `requestId` to error payloads without exposing stack traces.

---

## 2. Additive Prisma Schema Extensions (`backend/prisma/schema.prisma`)

```prisma
model AdminAuditLog {
  id           String   @id @default(uuid()) @db.Uuid
  actorUserId  String   @db.Uuid
  actorEmail   String
  action       String   // e.g. USER_PLAN_UPDATED, USER_ROLE_UPDATED, USER_SOFT_DELETED, FOOD_VERIFIED, EXERCISE_CREATED
  targetType   String   // USER | FOOD_CATALOG | EXERCISE_CATALOG | SYSTEM
  targetId     String
  summary      String
  metadata     Json?
  createdAt    DateTime @default(now())

  actor User @relation("AdminActorLogs", fields: [actorUserId], references: [id], onDelete: Cascade)

  @@index([actorUserId, createdAt])
  @@index([targetType, createdAt])
  @@index([action, createdAt])
}
```
And on `User`:
```prisma
  adminAuditLogs            AdminAuditLog[] @relation("AdminActorLogs")
```

---

## 3. Backend Module Design (`backend/src/`)

### 3.1 `AdminModule` (`/api/v1/admin`)
Class-level guards: `@UseGuards(JwtAuthGuard, RolesGuard, UserThrottlerGuard)` and `@Roles(UserRole.ADMIN)`.

| Method & Path | Summary | Guards / Controls |
|---|---|---|
| `GET /api/v1/admin/overview` | Aggregate user, catalog, 24h/30d AI usage & cost, wearable syncs, DB health (`SELECT 1`) | Aggregate counts only |
| `GET /api/v1/admin/users` | Paginated user governance table (`q`, `role`, `planTier`, `includeDeleted`, `page`, `limit <= 100`) | Projects safe fields; never selects `passwordHash` |
| `PATCH /api/v1/admin/users/:id` | Update `planTier`, `role`, or `isDeleted` (`ParseUUIDPipe`) | Blocks self `role`/`isDeleted` change -> `400`; revokes tokens on delete; logs `AdminAuditLog` |
| `GET /api/v1/admin/foods` | Paginated search across global & custom `FoodCatalogItem` (`q`, `scope=ALL\|GLOBAL\|CUSTOM`, `verifiedOnly`, `limit <= 100`) | Returns macro/allergen/barcode fields |
| `POST /api/v1/admin/foods` | Create verified global curated food (`createdByUserId = null, isVerified = true`) | Validates macro/barcode bounds + logs `AdminAuditLog` |
| `PATCH /api/v1/admin/foods/:id` | Edit or verify/promote (`promoteToGlobal: true`) a `FoodCatalogItem` (`ParseUUIDPipe`) | Logs `AdminAuditLog` |
| `DELETE /api/v1/admin/foods/:id` | Remove a `FoodCatalogItem` (`ParseUUIDPipe`) | Logs `AdminAuditLog` |
| `GET /api/v1/admin/exercises` | Paginated search across global & custom `ExerciseCatalogItem` | Returns pattern/muscle/equipment fields |
| `POST /api/v1/admin/exercises` | Create verified global curated exercise | Validates enum/fields + logs `AdminAuditLog` |
| `PATCH /api/v1/admin/exercises/:id` | Edit or verify/promote (`promoteToGlobal: true`) an `ExerciseCatalogItem` (`ParseUUIDPipe`) | Logs `AdminAuditLog` |
| `DELETE /api/v1/admin/exercises/:id` | Remove an `ExerciseCatalogItem` (`ParseUUIDPipe`) | Logs `AdminAuditLog` |
| `GET /api/v1/admin/ai-usage` | Aggregate 7d/30d AI requests, prompt/response tokens, USD cost by `featureType` + masked top users | Zero conversation/prompt content |
| `GET /api/v1/admin/audit-logs` | Paginated chronological `AdminAuditLog` rows (`action`, `targetType`, `limit <= 100`) | Immutable read-only |

### 3.2 `UsersModule` Additions (`M14`)
- `GET /api/v1/users/me/export`:
  - Returns `{ exportedAt, schemaVersion: 'nutriai-export-v1', account, profile, goals, bodyMeasurements, meals, waterLogs, workouts, dailyActivity, cardioSessions, weightLogs, habits, sleepRecovery, notificationPreference, wearableConnections (provider/status only, ZERO tokens) }`.
- `DELETE /api/v1/users/me`:
  - Body: `DeleteMyAccountDto` (`{ currentPassword: string (1..128) }`).
  - Verifies `bcrypt.compare(dto.currentPassword, user.passwordHash)` (`401 Unauthorized` on mismatch).
  - Transactionally soft-deletes account (`deletedAt = now()`), revokes `RefreshToken` rows, revokes `PushSubscription` rows, clears `WearableConnection.accessTokenEnc`, and returns `{ deleted: true, deletedAt }`.

### 3.3 Request Correlation & Hardening (`backend/src/`)
- Add `RequestCorrelationMiddleware` (`backend/src/common/middleware/request-correlation.middleware.ts`) registered in `AppModule` / `main.ts` so every response includes a validated `x-request-id` header (`<= 64` safe chars).
- Add `backend/prisma/promote-admin.ts` script (`npx ts-node prisma/promote-admin.ts <email>`) for operator bootstrap without hardcoding admin credentials or adding insecure HTTP promotion routes.
- Update `backend/src/app.controller.spec.ts` to mock `PrismaService` properly so `npm test` passes `100%` without excluding any spec file.

---

## 4. Next.js BFF & Web PWA (`web-app/`)
1. **BFF (`web-app/src/lib/server/bff.ts` & `route.ts`):**
   - Add `'admin'` to `ALLOWED_PROXY_PREFIXES` and `SENSITIVE_CACHE_PREFIXES` (`Cache-Control: no-store, private`).
2. **Client Contracts & Hooks (`web-app/src/lib/contracts/api.ts`, `client.ts`, `hooks/use-phase7.ts`):**
   - Add Zod schemas + `nutriApi` methods + TanStack Query hooks for `/api/v1/admin/*` and `/api/v1/users/me/{export,delete}`.
3. **Routes & Components:**
   - `web-app/src/app/admin/page.tsx` + `web-app/src/components/admin/AdminConsole.tsx`: RBAC-aware Admin Console (shows fail-closed `403`/unauthorized notice to non-admin users, 4 clean mobile-responsive tabs for Overview, Users, Catalog Curation, AI & Audit Logs).
   - `web-app/src/components/layout/app-shell.tsx`: Render `Admin` link in desktop left rail & mobile quick settings link strictly when `authenticated && user?.role === 'ADMIN'`.
   - `web-app/src/app/settings/page.tsx`: Add **"Privacy & Account Data"** card under General tab with **"Export My Data (JSON)"** download trigger and **"Delete Account"** password confirmation dialog calling `DELETE /api/v1/users/me` followed by `nutriApi.logout()`.
