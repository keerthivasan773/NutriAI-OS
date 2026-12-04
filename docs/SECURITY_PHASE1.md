# NutriAI OS — Phase 1 Security Architecture & Hardening Specification

**Scope:** Phase 1 Onboarding, `UserProfile`, `BodyMeasurement`, `TransformationGoal`, Backend Auth/API Hardening, and `web-app/` BFF Session Security  
**Baseline:** OpenClone 19-Point SaaS Security Baseline & STRIDE Threat Modeling

---

## 1. Phase 1 STRIDE Threat Model & Security Controls

### 1.1 Assets in Scope
1. **`UserProfile` & `BodyMeasurement` (Sensitive Health / Biometric PII):** Height, weight, age, optional biological sex, circumference measurements, body fat estimates, dietary preferences, allergies.
2. **`TransformationGoal` (Metabolic Targets):** Goal type, target weight, weekly rate, daily calorie target, macro split, projected timeline.
3. **`web-app/` BFF Session Cookies:** `nutriai_access_token` (15m JWT), `nutriai_refresh_token` (30d opaque UUID), `nutriai_user_profile` (non-sensitive display metadata only).

### 1.2 STRIDE Threat Matrix

| Category | Asset / Component | Threat Scenario | Likelihood / Impact | Required Mitigation & Control |
|---|---|---|---|---|
| **Spoofing (S)** | Auth / BFF Cookies / JWT | Forged JWT (`alg: none` or weak `JWT_ACCESS_SECRET`), stolen refresh token, or spoofed `userId`. | High / Critical | Fail-closed startup validation requiring `>= 32`-char `JWT_ACCESS_SECRET` in production; pin `algorithms: ['HS256']` in `JwtStrategy` & `JwtModule`; derive `userId` exclusively from `@CurrentUser('id')`. |
| **Tampering (T)** | `UserProfile`, `TransformationGoal`, BFF Proxy | Negative height/weight, `NaN`/`Infinity`, age `< 13`, dangerous caloric floor (`< 1200` kcal), `role`/`planTier` privilege escalation, path traversal (`../`) or CSRF on BFF routes. | High / High | Global `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true })` + `allowNaN: false, allowInfinity: false` + server-side caloric floor checks; explicit `Origin`/`Host` CSRF check on mutating BFF routes; path allowlist in `v1/[...path]/route.ts`. |
| **Repudiation (R)** | `UserProfile` / `TransformationGoal` / Auth Events | Unlogged privilege/goal mutations or session revocations. | Medium / Medium | Structured security logs (timestamp, `userId`, action, outcome) without logging raw tokens, passwords, or biometric PII. |
| **Information Disclosure (I)** | Biometric PII, CORS, Cookies, Swagger | IDOR/BOLA reading another user's profile; CORS `'*'` with `credentials: true`; Swagger exposed in prod; storing biometrics in cookies/`localStorage`. | High / Critical | Enforce `JwtAuthGuard` + `where: { userId }` DB scoping; fail closed on missing `CORS_ALLOWED_ORIGINS` in prod (never `'*'` with `credentials: true`); disable Swagger in prod; keep biometrics strictly out of cookies/`localStorage`; mask Prisma errors. |
| **Denial of Service (D)** | Auth Endpoints, BFF Refresh Race | Credential stuffing on `/auth/login` & `/register`; parallel `401` refreshes triggering backend refresh-token reuse revocation. | High / High | Apply `ThrottlerGuard` on `AuthController`; wrap refresh rotation in atomic `prisma.$transaction` (`updateMany` where `revokedAt: null`); add single-flight refresh lock in BFF proxy. |
| **Elevation of Privilege (E)** | `AuthController.logout`, `UsersController`, RBAC | Cross-user refresh token revocation in `logout`; client supplying `role: ADMIN` or `planTier: PRO`. | Medium / High | Scope `logout` revocation to `{ tokenHash, userId }`; omit `role`/`planTier` from all user/register DTOs; enforce `@Roles()` + `RolesGuard`. |

---

## 2. Backend Hardening Requirements (NestJS + Prisma)

1. **Mandatory Guarding & RBAC:** `UsersController` at `@Controller('api/v1/users')` MUST enforce `@UseGuards(JwtAuthGuard)` at class level. Implement `@Roles(...)` + `RolesGuard` checking `user.role`. Reject soft-deleted accounts (`deletedAt != null`) in `AuthService` and `JwtStrategy`.
2. **Auth Lifecycle Fixes (`backend/src/auth/`):**
   - Pin `algorithms: ['HS256']` in `JwtStrategy` and `JwtModule`; validate `JWT_ACCESS_SECRET` length on startup (fail-closed in `production`).
   - Scope `AuthService.logout(userId, refreshToken)` to `where: { tokenHash, userId }` (fix cross-user BOLA revocation).
   - Parse `JWT_REFRESH_EXPIRES_IN` properly across `d/h/m/s` units and perform refresh token rotation atomically via `prisma.$transaction` + `updateMany({ where: { id, revokedAt: null } })`.
   - Enforce `@UseGuards(ThrottlerGuard)` on `AuthController` (`login`, `register`, `refresh`).
3. **Strict `userId` Scoping & Bounds:** Never accept `userId`, `role`, or `planTier` in user/onboarding DTOs. Enforce finite numeric bounds (`@IsNumber({ allowNaN: false, allowInfinity: false })`) and clinical caloric safety floors server-side.
4. **CORS & Security Headers (`backend/src/main.ts`):**
   - Remove unsafe `origin: '*'` fallback when `credentials: true`. Require explicit `CORS_ALLOWED_ORIGINS` in `production` (defaulting to `['http://localhost:3001']` only in local dev).
   - Register `helmet` middleware and disable Swagger in `production` unless explicitly overridden.

---

## 3. Frontend & BFF Hardening Requirements (`web-app/`)

1. **Cookie & CSRF Hygiene (`web-app/src/lib/server/bff.ts`):**
   - Keep `httpOnly: true`, `sameSite: 'lax'`, `path: '/'`, `secure: isProduction`.
   - Validate `Origin`/`Host` header on mutating BFF requests (`POST`/`PUT`/`PATCH`/`DELETE`) to prevent cross-site request forgery.
   - Check JWT `exp` on `/api/auth/session` and trigger transparent refresh when expired.
   - Implement single-flight in-memory refresh deduplication keyed by refresh token hash in `v1/[...path]/route.ts` so parallel 401s do not trigger reuse detection.
2. **Proxy Allowlist & Path Traversal Defense (`v1/[...path]/route.ts`):**
   - Reject `.`, `..`, backslashes, empty segments, and encoded path separators; allowlist top-level prefixes (`auth`, `users`, `nutrition`, `workouts`, `ai`).
   - Validate `/api/auth/login` and `/api/auth/register` bodies with `zod` before forwarding.
3. **Zero Biometrics in Cookies/Storage & Zero Client Secrets:**
   - Keep `nutriai_user_profile` limited to `{ id, email, name, role, planTier }`. Never store `age`, `sex`, `heightCm`, `weightKg`, measurements, or goals in cookies.
   - Set `Cache-Control: no-store, private` on BFF responses for `/api/v1/users/*`.

---

## 4. Mandatory Phase 1 Gate B Security Checklist

- `[ ]` **G1:** Unauthenticated `GET/POST/PUT` on `/api/v1/users/me/*` returns `401 Unauthorized`.
- `[ ]` **G2:** BOLA/IDOR test confirms User A cannot read/overwrite User B profile/goals or supply `userId`/`role`/`planTier` (`400`/`403`).
- `[ ]` **G3:** `POST /api/v1/auth/logout` with another user's refresh token does NOT revoke that user's token.
- `[ ]` **G4:** Unsafe caloric floors (`<1200` / `<1500` / `<1350`) and invalid bounds (`NaN`, negative weights, age `<13`) rejected or safely clamped per spec.
- `[ ]` **G5:** Optional/null `sex` handled safely without leaking assumptions or crashing BMR calculation.
- `[ ]` **G6:** CORS rejects untrusted origins and never serves `Access-Control-Allow-Origin: *` alongside `credentials: true`.
- `[ ]` **G7:** JWT pinned to `HS256` (`alg: none` rejected); auth rate limiting (`429`) active on `AuthController`.
- `[ ]` **G8:** BFF validates `Origin`, blocks path traversal (`..`), and handles concurrent `401` refreshes via single-flight lock without session lockout.
- `[ ]` **G9:** Zero tokens or secrets in `localStorage` or client bundle; zero biometric fields in cookies.
