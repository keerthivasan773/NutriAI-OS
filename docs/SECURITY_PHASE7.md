# NutriAI OS — Phase 7 Security Architecture, STRIDE Threat Model & Hardening Specification

**Scope:** Phase 7 (`M15` Admin Console `/api/v1/admin/*` & `/admin`, `M14` Self-Service Data Export `GET /api/v1/users/me/export` & Soft Deletion `DELETE /api/v1/users/me`, Request Correlation Hygiene, and BFF Hardening)  
**Baseline:** OpenClone 19-Point SaaS Security Baseline & Phases 1–6 Security Continuity

---

## 1. Assets & Trust Boundaries

1. **Admin Control Plane (`AdminModule`):** Privileged API endpoints managing user roles, subscription tiers, account soft-deletions/restorations, global catalog verification/editing, and platform-wide AI spend metrics.
2. **Immutable Audit Ledger (`AdminAuditLog`):** Chronological record attributing privileged admin changes (`actorUserId`, `action`, `targetType`, `targetId`, sanitized `summary`/`metadata`).
3. **Self-Service Account Export & Deletion (`UsersModule`):** Endpoint exporting personal multi-domain JSON records and password-authenticated soft-erasure endpoint invalidating credentials.
4. **Request Correlation (`x-request-id`) & Error Serialization:** Cross-cutting header sanitization and structured `HttpExceptionFilter` responses.
5. **Next.js BFF `'admin'` Proxy & `/admin` Console UI:** Authenticated proxy forwarding `/api/v1/admin/*` strictly with `no-store, private` headers and zero sensitive telemetry cached in browser storage.

---

## 2. STRIDE Threat Matrix

| Category | Asset / Vector | Threat Scenario | Required Mitigation |
|---|---|---|---|
| **Spoofing (S)** | `/api/v1/admin/*`, `/users/me/export`, `DELETE /users/me` | Stale JWT after user demotion or account soft-deletion; unauthenticated access; passwordless account deletion via stolen idle browser session. | `JwtStrategy.validate` queries live DB `user` (`deletedAt === null`, fresh `role`) on every request; `DELETE /api/v1/users/me` requires `bcrypt.compare(currentPassword, hash)`; CSRF origin validation in BFF. |
| **Tampering (T)** | `AdminModule` Catalog/Users, `x-request-id` | Client injecting `actorUserId`, arbitrary `AdminAuditLog` forgery, mass-assignment on catalog/user DTOs, CRLF/oversized `x-request-id` log injection. | Global `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })`; derive `actorUserId` exclusively from `@CurrentUser('id')`; `x-request-id` restricted to `/^[A-Za-z0-9_-]{8,64}$/` before echoing/logging. |
| **Repudiation (R)** | User tier/role/catalog edits | Disputed admin privilege changes or catalog removals. | Atomic DB persistence of `AdminAuditLog` recording actor, action, target ID, and non-sensitive diff summary; read-only `GET /audit-logs` with no update/delete endpoints. |
| **Information Disclosure (I)** | `/admin/users`, `/admin/ai-usage`, `/users/me/export`, BFF Cache | Leaking `passwordHash`, `RefreshToken.tokenHash`, `PushSubscription.p256dh`/`auth`, `WearableConnection.accessTokenEnc`, or private progress photo filesystem paths in admin views or GDPR export. | Strict Prisma `select` allowlists omitting all credential/token/storage-key fields; `/admin/ai-usage` returns aggregate metrics only (zero private coach chats); BFF `SENSITIVE_CACHE_PREFIXES` adds `'admin'` (`no-store, private`); zero secrets in `localStorage`. |
| **Denial of Service (D)** | `/admin/*` queries, `/users/me/export` | Unbounded pagination (`limit=100000`) or massive unthrottled export/admin requests. | `UserThrottlerGuard` across controllers; strict DTO pagination limits (`limit: 1..100`); bounded `take` caps on export collections. |
| **Elevation of Privilege (E)** | Standard `USER` calling `/admin/*`, Admin self-lockout, Self-promotion | Regular user invoking admin endpoints; self-registration setting `role: ADMIN`; admin demoting/deleting themselves leaving zero active admins. | Class-level `@UseGuards(JwtAuthGuard, RolesGuard, UserThrottlerGuard)` + `@Roles(UserRole.ADMIN)`; `RegisterDto` rejects `role`/`planTier` (`forbidNonWhitelisted`); `AdminService` explicitly blocks `targetUserId === actorUserId` for `role` or `isDeleted` mutations (`400 SELF_MODIFICATION_FORBIDDEN`). |

---

## 3. Mandatory Phase 7 Gate B/C Security Checklist (`G7-1` .. `G7-8`)

| Gate ID | Verification Requirement | Status |
|---|---|---|
| **G7-1** | Every `/api/v1/admin/*` route enforces `JwtAuthGuard` (`401` unauthenticated) and `RolesGuard` + `@Roles(UserRole.ADMIN)` (`403 Forbidden` for `role: USER`), with `UserThrottlerGuard` enabled. | `[x]` |
| **G7-2** | Self-registration (`POST /api/v1/auth/register`) strictly defaults to `USER`/`FREE` (`400` on `role`/`planTier` injection), zero HTTP admin self-promotion routes exist, and `PATCH /api/v1/admin/users/:id` blocks admin self-demotion or self-deletion (`400`). | `[x]` |
| **G7-3** | Every admin mutation (`planTier`, `role`, `isDeleted`, Food & Exercise create/update/verify/delete) writes an immutable `AdminAuditLog` record attributed to `@CurrentUser('id')` with no credentials or secrets persisted in `metadata`. | `[x]` |
| **G7-4** | `/api/v1/admin/users` and `/api/v1/admin/ai-usage` never return `passwordHash`, token hashes, private chat content, or raw health photos, and enforce pagination caps (`limit <= 100`). | `[x]` |
| **G7-5** | `GET /api/v1/users/me/export` exports strictly caller-owned records via `@CurrentUser('id')` and strips `passwordHash`, `RefreshToken`, `p256dh`, `auth`, `accessTokenEnc`, and server `storageKey` paths. | `[x]` |
| **G7-6** | `DELETE /api/v1/users/me` verifies `currentPassword` via `bcrypt.compare` (`401` on wrong password), atomically sets `deletedAt`, revokes refresh tokens & push subscriptions, purges wearable encrypted tokens, and blocks subsequent JWT/login/refresh access (`401`). | `[x]` |
| **G7-7** | `RequestCorrelationMiddleware` validates `x-request-id` against `/^[A-Za-z0-9_-]{8,64}$/` (generating fresh UUID on invalid headers) and `HttpExceptionFilter` masks unhandled exceptions safely. | `[x]` |
| **G7-8** | Next.js BFF adds `'admin'` to `ALLOWED_PROXY_PREFIXES` and `SENSITIVE_CACHE_PREFIXES` (`Cache-Control: no-store, private`), `/admin` link renders only when `user?.role === 'ADMIN'`, and zero secrets or admin/export payloads are stored in `localStorage`. | `[x]` |
