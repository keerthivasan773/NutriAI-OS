# NutriAI OS — Phase 8 System Architecture Specification (Google OAuth2+PKCE, Interactive Coaching Reports & GPU Motion Primitives)

**Document ID:** `ARCH-NUTRIAI-PHASE8-001`  
**Status:** Approved Gate A Specification  
**Topology:** Modular Monolith (`NestJS 11 + Prisma 6.19.3 + PostgreSQL` serving `Next.js 16.4.6` BFF PWA)  
**Compatibility:** Strictly additive over Phases 0–7 (`docs/ARCHITECTURE_PHASE1.md`..`docs/ARCHITECTURE_PHASE7.md`). Zero breaking changes to existing `/api/v1/*` contracts, `HttpOnly` cookie session model, or `nutriai_os/`.

---

## 1. Executive Summary & Architectural Scope

Phase 8 elevates NutriAI OS authentication, coaching report consumption, and UI motion craft while preserving the existing Modular Monolith + Next.js BFF security perimeter:

1. **Passwordless Google Sign-In (`AuthModule` + Next.js BFF OAuth 2.0 + PKCE):**
   - Adds `AuthProvider` (`LOCAL | GOOGLE`), nullable `User.passwordHash`, and unique `User.googleId` to PostgreSQL.
   - Implements a confidential OAuth 2.0 Authorization Code + PKCE (`S256`) flow inside Next.js BFF route handlers (`/api/auth/google/status`, `/api/auth/google`, `/api/auth/google/callback`) so `GOOGLE_CLIENT_SECRET` never reaches the browser.
   - Cryptographically verifies the Google `id_token` inside NestJS (`POST /api/v1/auth/google`) using `google-auth-library` / Google JWKS (`aud`, `iss`, `exp`, `email_verified === true`), links verified emails safely, blocks soft-deleted accounts (`deletedAt !== null -> 401`), and updates account deletion (`DELETE /api/v1/users/me`) to support passwordless Google accounts via `confirmText: 'DELETE'`.
2. **Interactive In-App Weekly Coaching Reports (`ReportsModule` + `WeeklyReportsPanel.tsx`):**
   - Adds `GET /api/v1/reports/weekly/:id` (strict `@CurrentUser('id')` + `ParseUUIDPipe`) returning the complete structured report breakdown, daily time series for sparklines, PR highlights, Measured vs. Estimated tags, and `UserProfile.weightUnit` conversion metadata.
   - Transitions the Web PWA (`WeeklyReportsPanel.tsx`) completely away from PDF download UX to a rich interactive in-app report canvas with clean `@media print` OS print formatting, while retaining `GET /api/v1/reports/weekly/:id/pdf` on the backend for API backward compatibility.
3. **GPU-Composited Motion System (`motion-primitives.tsx` + `globals.css`):**
   - Introduces zero-dependency, GPU-composited (`transform`, `opacity`, `stroke-dashoffset`) motion primitives (`PageTransition`, `AnimatedCount`, `RadialProgressRing`, `SparklineTrend`, `StaggerGroup`) with strict `@media (prefers-reduced-motion: reduce)` parity across CSS and React.

---

## 2. System Topology & Flow Diagrams

```mermaid
flowchart TD
    Browser["Web PWA Client (React 19 / Next.js Client)"]
    BFFAuth["Next.js BFF Auth Routes (/api/auth/google/* & /api/auth/session)"]
    BFFProxy["Next.js BFF API Proxy (/api/v1/[...path])"]
    GoogleOAuth["Google OAuth2 & JWKS (accounts.google.com / oauth2.googleapis.com)"]
    NestAuth["NestJS AuthModule (POST /api/v1/auth/google, login, refresh)"]
    NestUsers["NestJS UsersModule (/users/me/profile, DELETE /users/me)"]
    NestReports["NestJS ReportsModule (GET /reports/weekly/:id, generate, pdf)"]
    Postgres[("PostgreSQL (User, RefreshToken, WeeklyReport, DailyLogs)")]

    Browser -->|"GET /api/auth/google"| BFFAuth
    BFFAuth -->|"302 Redirect + PKCE S256 + state"| GoogleOAuth
    GoogleOAuth -->|"302 Callback ?code&state"| BFFAuth
    BFFAuth -->|"Exchange code + code_verifier + client_secret"| GoogleOAuth
    BFFAuth -->|"POST /api/v1/auth/google { idToken }"| NestAuth
    NestAuth -->|"Verify signature & JWKS"| GoogleOAuth
    NestAuth -->|"Read/Link/Create User + RefreshToken"| Postgres
    Browser -->|"Same-origin cookies (HttpOnly)"| BFFProxy
    BFFProxy -->|"Bearer JWT"| NestUsers
    BFFProxy -->|"Bearer JWT"| NestReports
    NestUsers --> Postgres
    NestReports --> Postgres
```

---

## 3. Architecture Decision Records (`ADR-028` – `ADR-032`)

- **`ADR-028` (Nullable `passwordHash`, `AuthProvider` & Verified-Email Linking):** Add `enum AuthProvider { LOCAL GOOGLE }`, make `User.passwordHash` nullable (`String?`), add `googleId String? @unique`, and `authProvider AuthProvider @default(LOCAL)`. Link verified Google emails cleanly to active existing accounts without altering password hashes; guard every `bcrypt.compare` caller against `null`.
- **`ADR-029` (Next.js BFF OAuth 2.0 + PKCE):** `/api/auth/google` generates cryptographic `state` + PKCE `code_verifier` (`S256`) stored in an HMAC-SHA256-signed `HttpOnly` `SameSite=Lax` cookie (`nutriai_oauth_tx`); `/api/auth/google/callback` exchanges the code server-side and forwards `id_token` to NestJS `POST /api/v1/auth/google`.
- **`ADR-030` (Dual-Mode Destructive Re-Authentication):** Expose derived `hasPassword: boolean` (`user.passwordHash !== null`) in profile/session payloads; enforce `currentPassword` (`bcrypt.compare`) whenever `hasPassword === true`, and exact `confirmText === 'DELETE'` strictly when `hasPassword === false`.
- **`ADR-031` (Interactive In-App Report Canvas):** Add `GET /api/v1/reports/weekly/:id` returning full structured sections, daily sparkline series, and unit conversion factors; replace PDF download UX in `WeeklyReportsPanel.tsx` with the interactive canvas while retaining `/pdf` on the backend for backward compatibility.
- **`ADR-032` (GPU-Only Motion Primitives):** Animate only `transform`, `opacity`, and SVG `stroke-dashoffset` with strict `prefers-reduced-motion: reduce` instant settlement across CSS and React.

---

## 4. Additive Prisma Schema & Safe SQL Migration (`backend/prisma/`)

```prisma
enum AuthProvider {
  LOCAL
  GOOGLE
}

model User {
  id               String          @id @default(uuid()) @db.Uuid
  email            String          @unique
  passwordHash     String?
  googleId         String?         @unique
  authProvider     AuthProvider    @default(LOCAL)
  name             String
  // ...all existing fields & relations preserved
}
```

SQL migration:
```sql
CREATE TYPE "AuthProvider" AS ENUM ('LOCAL', 'GOOGLE');

ALTER TABLE "User"
  ALTER COLUMN "passwordHash" DROP NOT NULL,
  ADD COLUMN "googleId" TEXT,
  ADD COLUMN "authProvider" "AuthProvider" NOT NULL DEFAULT 'LOCAL';

CREATE UNIQUE INDEX "User_googleId_key" ON "User"("googleId");
```

---

## 5. Backend & Frontend Contracts

- **`POST /api/v1/auth/google`**: Strict `GoogleAuthDto` (`{ idToken }`), cryptographic verification (`google-auth-library` `OAuth2Client.verifyIdToken`, checking `aud === GOOGLE_CLIENT_ID`, `iss`, `exp`, `email_verified === true`), blocking `deletedAt !== null` (`401`), issuing `{ data: { accessToken, refreshToken, isNewUser, user: { ..., authProvider, hasPassword, onboardingCompletedAt } } }`.
- **`POST /api/v1/auth/login`**: Rejects `!user.passwordHash` (`401`, `GOOGLE_ACCOUNT_PASSWORDLESS`) prior to `bcrypt.compare`.
- **`GET /api/v1/users/me/profile` & `DELETE /api/v1/users/me`**: Returns `hasPassword` & `authProvider`; `deleteMyAccount` checks `user.passwordHash !== null` (password) vs `=== null` (`confirmText === 'DELETE'`).
- **`GET /api/v1/reports/weekly/:id`**: Owner-scoped `@Param('id', ParseUUIDPipe)` endpoint returning `{ report, units, factsUsed, estimates, sections, series, disclaimer }`.
- **`web-app/`**:
  - `GET /api/auth/google/status`, `GET /api/auth/google`, `GET /api/auth/google/callback`
  - `/login` & `/register` Google CTA buttons with honest unconfigured feedback when OAuth env credentials are absent
  - `/settings` `AccountPrivacyPanel` dual-mode delete confirmation (`hasPassword`)
  - `/progress` `WeeklyReportsPanel` interactive multi-section report canvas with animated rings & sparklines (zero primary PDF download UI)
  - `motion-primitives.tsx` + `globals.css` GPU-composited animations + `RestTimerBar` radial countdown ring
