# NutriAI OS — Phase 9 System Architecture Specification

**Architecture ID:** `ARCH-NUTRIAI-PHASE9-001`  
**Status:** Proposed for Implementation  
**Topology:** `modular_monolith` (NestJS Modular Monolith + PostgreSQL/Prisma) behind a Next.js BFF & PWA (`web-app/`)  
**Governing ADRs:** `ADR-033` through `ADR-038`  
**Compatibility Contract:** Strictly additive database schema, REST endpoints, DTOs, and BFF cookies/routes — zero breaking changes to Phase 1–8 clients or existing persisted rows.

---

## 1. Context, Subdomains & Quality Attribute Scenarios

### 1.1 Phase 9 Domain Classification

| Subdomain | Classification | Phase 9 Scope | Primary Modules / Files |
|---|---|---|---|
| **Identity & Session Security** | Supporting (Security-Critical) | 2-step OTP challenge across Email & Google OAuth flows, account lockout, refresh token client binding (`ipHash`, `userAgentHash`), `logout-all`, strict JWT `iss`/`aud`/`jti`, HMAC challenge cookie | `AuthModule`, `EmailModule`, `web-app/src/app/api/auth/*`, `/verify-auth` |
| **Wearable Telemetry Sync** | Core | Direct Google Fit REST `dataset:aggregate` (`com.google.step_count.delta`), AES-256-GCM token storage & OAuth refresh, Takeout CSV mapper, 1-tap step sync | `WearablesModule`, `ActivityModule`, `web-app/src/app/api/auth/google-fit/*`, `/progress`, `/settings` |
| **Sleep & Circadian Engagement** | Core | Bedtime reminder & wake-up alarm scheduling, Web Audio API tone synthesis, snooze/dismiss/Log Sleep modal, SW alarm action handlers | `NotificationsModule`, `RecoveryModule`, `SleepAlarmManager`, `NotificationPreferencesPanel`, `sw.js` |
| **AI Meal Vision Verification** | Core | Gemini `responseSchema` + `temperature: 0.1`, optional user `dishHint`, `FoodAnalysisVerifier` (catalog match + Atwater kcal check), `isMockFallback` transparency | `AiModule` (`GeminiProvider`, `FoodAnalysisVerifier`), `MealPhotoScanDrawer` |
| **Edge & BFF Hardening** | Generic / Cross-Cutting | Strict Next.js CSP & security headers (`next.config.ts`), NestJS `main.ts` defense-in-depth headers & proxy IP hygiene | `web-app/next.config.ts`, `backend/src/main.ts` |

### 1.2 Quality Attribute Scenarios & Capacity Budgets

| Attribute | Target Scenario | Budget / Threshold | Enforcement Mechanism |
|---|---|---|---|
| **Auth Challenge Security** | Prevent brute-force OTP guessing & credential stuffing | `maxAttempts = 5`, 10-min OTP TTL, 60s resend cooldown, 15-min account lockout after 5 failed password logins | DB-atomic `updateMany` attempt counter & `consumedAt`, `ThrottlerGuard`, CSPRNG `crypto.randomInt` |
| **Token & Secret Confidentiality** | Zero plaintext OAuth/OTP secrets at rest or in browser | 0 plaintext tokens in DB or client JS; AES-256-GCM (`v1:iv:tag:ct`) for Google Fit tokens; HttpOnly HMAC cookies in BFF | `wearable-crypto-and-csv.ts`, `bff.ts`, `nutriai_auth_challenge` |
| **Google Fit Sync Latency & Resilience** | 1-tap sync completes cleanly or degrades without data loss | P95 `< 1500 ms` for 7-day `dataset:aggregate`; 10s upstream timeout + 1 jittered retry on 5xx; idempotent upsert | `AbortSignal.timeout(10_000)`, `ActivityService.upsertDailyActivity`, `WearableSyncLog` |
| **AI Vision Determinism & Accuracy** | Structured JSON compliance and energy sanity verification | `temperature: 0.1` + strict `responseSchema`; Atwater tolerance `max(35 kcal, 20% of 4P+4C+9F)` | `GeminiProvider`, `FoodAnalysisVerifier` |
| **Sleep Alarm Reliability** | Local alarm triggers within 15s of scheduled minute offline or online | 15s interval check in `SleepAlarmManager` + local deduplication key; zero external audio network dependency | `Intl.DateTimeFormat` timezone clock + Web Audio API oscillator synthesis |
| **CSP & XSS Defense** | Block inline script injection, framing, and unauthorized exfiltration | `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'` across all routes | `web-app/next.config.ts` `headers()`, `backend/src/main.ts` |

---

## 2. C4 Architecture & Sequence Diagrams

### 2.1 C4 Level 1 — System Context Diagram

```mermaid
flowchart TD
    User["User (Mobile / Desktop PWA)"]
    NutriAI["NutriAI OS Platform (Next.js PWA + BFF + NestJS API)"]
    EmailSvc["Email Provider (SMTP / Resend / SES)"]
    GoogleAuth["Google OAuth 2.0 & OIDC"]
    GoogleFit["Google Fitness REST API (fitness.googleapis.com)"]
    Gemini["Google Gemini Vision API"]
    PushRelay["Web Push Endpoints (FCM / APNs / Mozilla)"]

    User -->|"HTTPS / PWA UI, Camera, Web Audio Alarms"| NutriAI
    NutriAI -->|"Send 6-digit OTP verification emails"| EmailSvc
    EmailSvc -->|"Delivers OTP email"| User
    NutriAI -->|"OIDC + PKCE Auth & Fitness Scope OAuth"| GoogleAuth
    NutriAI -->|"dataset:aggregate step queries (OAuth Bearer)"| GoogleFit
    NutriAI -->|"Sanitized meal image + responseSchema + temp 0.1"| Gemini
    NutriAI -->|"RFC 8291/8292 Encrypted Web Push (Sleep/Wake/Reminders)"| PushRelay
    PushRelay -->|"Push wakeups to Service Worker"| User
```

### 2.2 C4 Level 2 — Container Diagram

```mermaid
flowchart TD
    subgraph Client["User Device (Browser / Installed PWA)"]
        NextUI["Next.js App Router UI (/verify-auth, /progress, /settings, MealPhotoScanDrawer, SleepAlarmManager)"]
        SW["Service Worker (web-app/public/sw.js)"]
        WebAudio["Web Audio Synthesizer (Chime / Soft Bell / Vibrate)"]
        NextUI --- WebAudio
        NextUI --- SW
    end

    subgraph BFF["Next.js BFF Server (web-app/)"]
        CSP["next.config.ts Strict CSP & Security Headers"]
        AuthBFF["Auth BFF (/api/auth/login, register, verify, resend, logout-all, google/*)"]
        FitBFF["Google Fit BFF (/api/auth/google-fit, callback, status)"]
        ProxyBFF["Authenticated API Proxy (/api/proxy/*)"]
        CSP --- AuthBFF
        CSP --- FitBFF
        CSP --- ProxyBFF
    end

    subgraph Backend["NestJS Modular Monolith (backend/)"]
        AuthMod["AuthModule (OTP Challenge, Lockout, Strict JWT)"]
        EmailMod["EmailModule (EmailDeliveryService)"]
        WearablesMod["WearablesModule (syncGoogleFitSteps, AES-256-GCM, CSV Mapper)"]
        ActivityMod["ActivityModule (upsertDailyActivity)"]
        NotifMod["NotificationsModule (Sleep/Wake Prefs & Push Dispatch)"]
        AiMod["AiModule (GeminiProvider, FoodAnalysisVerifier)"]
        RecoveryMod["RecoveryModule (SleepRecoveryLog)"]
    end

    DB[("PostgreSQL (Prisma ORM)")]

    NextUI -->|"HttpOnly Cookies + Same-Origin CSRF"| AuthBFF
    NextUI -->|"Same-Origin PKCE Trigger"| FitBFF
    NextUI -->|"Authenticated Requests"| ProxyBFF
    AuthBFF -->|"REST JSON"| AuthMod
    FitBFF -->|"Encrypted Token Handoff"| WearablesMod
    ProxyBFF -->|"Bearer JWT (iss/aud/jti)"| AuthMod
    ProxyBFF --> WearablesMod
    ProxyBFF --> NotifMod
    ProxyBFF --> AiMod
    ProxyBFF --> RecoveryMod
    AuthMod --> EmailMod
    WearablesMod --> ActivityMod
    AuthMod --> DB
    WearablesMod --> DB
    ActivityMod --> DB
    NotifMod --> DB
    AiMod --> DB
    RecoveryMod --> DB
```

### 2.3 Sequence 1 — Two-Step OTP Challenge (Email & Google OAuth)

```mermaid
sequenceDiagram
    actor U as User
    participant UI as Next.js UI & /verify-auth
    participant BFF as Next.js BFF (/api/auth/*)
    participant API as NestJS AuthController & AuthService
    participant Email as EmailDeliveryService
    participant DB as PostgreSQL

    U->>UI: Submit Email Login / Register or Google OAuth Callback
    UI->>BFF: POST /api/auth/login (or register / google callback)
    BFF->>API: POST /api/v1/auth/login (or register / google)
    API->>DB: Validate credentials / lockouts / user record
    Note over API,DB: Create AuthVerificationChallenge (6-digit CSPRNG OTP + salt + otpHash + 10m TTL)
    API->>DB: INSERT AuthVerificationChallenge
    API->>Email: Send OTP email (purpose-specific template)
    API-->>BFF: 200/201 { challengeRequired: true, challengeId, purpose, maskedEmail, expiresAt, isNewUser }
    BFF-->>UI: Set HttpOnly HMAC-signed nutriai_auth_challenge cookie; route to /verify-auth
    U->>UI: Enter 6-digit OTP on /verify-auth
    UI->>BFF: POST /api/auth/verify { code }
    BFF->>BFF: Verify HMAC nutriai_auth_challenge cookie
    BFF->>API: POST /api/v1/auth/verify-challenge { challengeId, code, ipHash, userAgentHash }
    API->>DB: Atomic check attempts < maxAttempts, not expired, not consumed
    alt Invalid OTP
        API->>DB: Increment attempts
        API-->>BFF: 401 INVALID_OTP_CODE (attemptsRemaining)
        BFF-->>UI: Show remaining attempts or challenge locked
    else Valid OTP
        API->>DB: Set consumedAt = now(), User.emailVerifiedAt = now(), reset failedLoginAttempts
        API->>DB: Issue RefreshToken (with ipHash, userAgentHash) + sign JWT (iss, aud, jti)
        API-->>BFF: 200 { accessToken, refreshToken, user }
        BFF-->>UI: Clear nutriai_auth_challenge; attach HttpOnly access/refresh/profile cookies; redirect
    end
```

### 2.4 Sequence 2 — Google Fit PKCE OAuth & 1-Tap Step Sync

```mermaid
sequenceDiagram
    actor U as User (/settings or /progress)
    participant BFF as Next.js BFF (/api/auth/google-fit/*)
    participant GoogleOAuth as Google OAuth2
    participant API as NestJS WearablesController & WearablesService
    participant FitAPI as Google Fitness REST API
    participant Act as ActivityService
    participant DB as PostgreSQL

    U->>BFF: GET /api/auth/google-fit?next=/progress
    BFF-->>U: Set HMAC PKCE cookie (nutriai_gfit_oauth_tx) & 302 to Google OAuth (fitness.activity.read, access_type=offline)
    U->>GoogleOAuth: Approve Fitness permission
    GoogleOAuth-->>BFF: GET /api/auth/google-fit/callback?code=...&state=...
    BFF->>BFF: Verify HMAC state + PKCE code_verifier
    BFF->>GoogleOAuth: POST /token (exchange code -> access_token, refresh_token, expires_in)
    BFF->>API: POST /api/v1/wearables/google-fit/connect (encrypted payload via Bearer JWT)
    API->>DB: Upsert WearableConnection (provider=GOOGLE_FIT, accessTokenEnc, refreshTokenEnc, tokenExpiresAt)
    BFF-->>U: 302 Redirect to /progress?gfit=connected

    U->>BFF: Click "Sync Steps" -> POST /api/proxy/wearables/google-fit/sync
    BFF->>API: POST /api/v1/wearables/google-fit/sync
    API->>DB: Load WearableConnection (GOOGLE_FIT)
    API->>API: Decrypt tokens (AES-256-GCM); refresh via Google OAuth if tokenExpiresAt <= now + 60s
    API->>FitAPI: POST /fitness/v1/users/me/dataset:aggregate (com.google.step_count.delta, 86400000ms buckets)
    FitAPI-->>API: Daily step buckets
    loop Each day bucket
        API->>Act: upsertDailyActivity(userId, { date, steps, source, externalHash, notes: "WEARABLE_SYNC" })
    end
    API->>DB: Create WearableSyncLog & update lastSyncedAt
    API-->>BFF: 200 Sync summary (imported, deduped, syncedAt)
```

### 2.5 Sequence 3 — Verified Meal Photo Vision & Atwater Validation

```mermaid
sequenceDiagram
    actor U as User (MealPhotoScanDrawer)
    participant API as NestJS AiController & AiService
    participant San as image-sanitizer.ts
    participant LLM as GeminiProvider / MockLlmProvider
    participant Ver as FoodAnalysisVerifier
    participant DB as PostgreSQL (FoodCatalogItem & UserProfile)

    U->>API: POST /api/v1/ai/nutrition/analyze-meal (multipart: image, optional dishHint)
    API->>API: assertDailyQuota(userId) & detectVerifiedImageMime()
    API->>San: sanitizeAndStripProgressImage() (re-encode + strip EXIF)
    API->>LLM: analyzeImage({ imageBuffer, mimeType, prompt + UNTRUSTED_USER_DATA_JSON(dishHint), responseSchema, temperature: 0.1 })
    LLM-->>API: Structured MealAnalysis JSON + modelName
    API->>DB: Query FoodCatalogItem (top candidates) & UserProfile.allergies
    API->>Ver: verifyAndEnrich(rawAnalysis, catalogRows, userAllergies, isMockFallback)
    Ver->>Ver: Clamp macro bounds, match FoodCatalogItem (catalogItemId), check allergens
    Ver->>Ver: Run Atwater consistency check (4*P + 4*C + 9*F vs reported calories)
    Ver-->>API: Enriched MealAnalysisResponseDto (atwaterVerified, verificationWarnings, isMockFallback, exifStripped)
    API-->>U: 200 Verified draft items for user confirmation
```

---

## 3. Strictly Additive Prisma Schema & SQL Migration

### 3.1 Additive Prisma Schema Deltas (`backend/prisma/schema.prisma`)

All additions preserve existing rows and columns using nullable fields, explicit defaults, and additive enum values.

```prisma
// ─── Additive Enums ──────────────────────────────────────────────────────────

enum VerificationPurpose {
  EMAIL_REGISTER
  EMAIL_LOGIN
  GOOGLE_SIGNUP
  GOOGLE_SIGNIN
}

enum SleepAlarmTone {
  GENTLE_CHIME
  SOFT_BELL
  VIBRATE_ONLY
}

// Existing enum WearableProvider (add GOOGLE_FIT)
enum WearableProvider {
  APPLE_HEALTH
  HEALTH_CONNECT
  GARMIN
  FITBIT
  STRAVA
  GOOGLE_FIT
}

// ─── Additive Columns on Existing Models ─────────────────────────────────────

model User {
  // ... existing fields preserved unchanged ...
  emailVerifiedAt           DateTime?
  failedLoginAttempts       Int                         @default(0)
  lockedUntil               DateTime?

  // ... existing relations preserved unchanged ...
  authVerificationChallenges AuthVerificationChallenge[]
}

model RefreshToken {
  // ... existing fields preserved unchanged ...
  ipHash        String?
  userAgentHash String?
}

model WearableConnection {
  // ... existing fields preserved unchanged ...
  refreshTokenEnc String?
  tokenExpiresAt  DateTime?
}

model NotificationPreference {
  // ... existing fields preserved unchanged ...
  sleepReminderEnabled Boolean        @default(false)
  sleepBedtime         String         @default("22:30")
  wakeAlarmEnabled     Boolean        @default(false)
  wakeAlarmTime        String         @default("06:30")
  sleepAlarmTone       SleepAlarmTone @default(GENTLE_CHIME)
  snoozeMinutes        Int            @default(10)
}

// ─── New Model ───────────────────────────────────────────────────────────────

model AuthVerificationChallenge {
  id              String              @id @default(uuid()) @db.Uuid
  userId          String              @db.Uuid
  purpose         VerificationPurpose
  email           String
  otpHash         String
  salt            String
  attempts        Int                 @default(0)
  maxAttempts     Int                 @default(5)
  resendCount     Int                 @default(0)
  lastSentAt      DateTime            @default(now())
  expiresAt       DateTime
  consumedAt      DateTime?
  deliveryChannel String              @default("EMAIL")
  isNewUser       Boolean             @default(false)
  createdAt       DateTime            @default(now())

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId, purpose])
  @@index([expiresAt])
}
```

> [!NOTE]
> **`ActivitySource` Compatibility Note:** In `backend/prisma/schema.prisma`, `DailyActivityLog.source` uses `enum ActivitySource` (`MANUAL`, `APPLE_HEALTH`, `HEALTH_CONNECT`, `GARMIN`, `STRAVA`, `FITBIT`, `OTHER_WEARABLE`). To keep `ActivitySource` strictly additive without breaking existing callers, `WearablesService.syncGoogleFitSteps` either maps `GOOGLE_FIT` to `ActivitySource.OTHER_WEARABLE` with `notes: 'WEARABLE_SYNC:GOOGLE_FIT'` (zero extra enum migration needed) OR adds `GOOGLE_FIT` to `ActivitySource` alongside `WearableProvider.GOOGLE_FIT` while passing `operation: 'WEARABLE_SYNC'` in idempotency/sync logs.

### 3.2 Additive SQL Migration (`migration.sql`)

```sql
-- Phase 9 Strictly Additive Migration (idempotent & non-destructive)

DO $$ BEGIN
  CREATE TYPE "VerificationPurpose" AS ENUM (
    'EMAIL_REGISTER',
    'EMAIL_LOGIN',
    'GOOGLE_SIGNUP',
    'GOOGLE_SIGNIN'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "SleepAlarmTone" AS ENUM (
    'GENTLE_CHIME',
    'SOFT_BELL',
    'VIBRATE_ONLY'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

ALTER TYPE "WearableProvider" ADD VALUE IF NOT EXISTS 'GOOGLE_FIT';

ALTER TABLE "User"
  ADD COLUMN IF NOT EXISTS "emailVerifiedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "failedLoginAttempts" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "lockedUntil" TIMESTAMP(3);

ALTER TABLE "RefreshToken"
  ADD COLUMN IF NOT EXISTS "ipHash" TEXT,
  ADD COLUMN IF NOT EXISTS "userAgentHash" TEXT;

ALTER TABLE "WearableConnection"
  ADD COLUMN IF NOT EXISTS "refreshTokenEnc" TEXT,
  ADD COLUMN IF NOT EXISTS "tokenExpiresAt" TIMESTAMP(3);

ALTER TABLE "NotificationPreference"
  ADD COLUMN IF NOT EXISTS "sleepReminderEnabled" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "sleepBedtime" TEXT NOT NULL DEFAULT '22:30',
  ADD COLUMN IF NOT EXISTS "wakeAlarmEnabled" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "wakeAlarmTime" TEXT NOT NULL DEFAULT '06:30',
  ADD COLUMN IF NOT EXISTS "sleepAlarmTone" "SleepAlarmTone" NOT NULL DEFAULT 'GENTLE_CHIME',
  ADD COLUMN IF NOT EXISTS "snoozeMinutes" INTEGER NOT NULL DEFAULT 10;

CREATE TABLE IF NOT EXISTS "AuthVerificationChallenge" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "purpose" "VerificationPurpose" NOT NULL,
  "email" TEXT NOT NULL,
  "otpHash" TEXT NOT NULL,
  "salt" TEXT NOT NULL,
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "maxAttempts" INTEGER NOT NULL DEFAULT 5,
  "resendCount" INTEGER NOT NULL DEFAULT 0,
  "lastSentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "consumedAt" TIMESTAMP(3),
  "deliveryChannel" TEXT NOT NULL DEFAULT 'EMAIL',
  "isNewUser" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AuthVerificationChallenge_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "AuthVerificationChallenge_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "AuthVerificationChallenge_userId_purpose_idx"
  ON "AuthVerificationChallenge"("userId", "purpose");

CREATE INDEX IF NOT EXISTS "AuthVerificationChallenge_expiresAt_idx"
  ON "AuthVerificationChallenge"("expiresAt");
```

---

## 4. Backend Module Specifications (`backend/src/`)

### 4.1 `AuthModule` & `EmailModule` (`EmailDeliveryService`)

1. **Module Boundary (`backend/src/email/`)**:
   - `EmailModule` exports `EmailDeliveryService` and is imported by `AuthModule`.
   - `EmailDeliveryService` depends on an injectable `'EMAIL_TRANSPORT'` interface (`sendMail({ to, subject, text, html })`):
     - **SMTP / API Provider** (when `SMTP_HOST` or `RESEND_API_KEY` is configured): sends TLS-authenticated transactional OTP mail with 8s timeout.
     - **Non-Production / Test Fallback Transport**: when `NODE_ENV !== 'production'` and mail credentials are absent, logs a redacted notice (never logs the plaintext OTP in production; in `NODE_ENV === 'test'`, stores in an inspectable in-memory test outbox only).
2. **2-Step OTP Challenge Lifecycle (`AuthService` & `AuthController`)**:
   - **Challenge Issuance**:
     - `POST /api/v1/auth/register` -> creates user (`emailVerifiedAt: null`), issues `AuthVerificationChallenge` with `purpose = EMAIL_REGISTER`, `isNewUser = true`.
     - `POST /api/v1/auth/login` -> checks `lockedUntil > now` (returns `423 Locked` / `401 ACCOUNT_LOCKED` with `retryAfterSeconds`). On bad password, atomically increments `failedLoginAttempts`; when `failedLoginAttempts >= 5`, sets `lockedUntil = now + 15m`. On valid password, resets `failedLoginAttempts = 0`, `lockedUntil = null`, and issues `purpose = EMAIL_LOGIN`.
     - `POST /api/v1/auth/google` -> verifies Google OIDC `idToken` (`iss`, `aud`, `email_verified`), determines `isNewUser`, and issues `purpose = isNewUser ? GOOGLE_SIGNUP : GOOGLE_SIGNIN` (never returns JWTs before OTP verification).
   - **OTP Cryptographic Derivation**:
     - `code = String(crypto.randomInt(100000, 1000000))` (6 digits).
     - `salt = crypto.randomBytes(16).toString('hex')`.
     - `otpHash = crypto.scryptSync(code, salt, 32).toString('hex')` (or HMAC-SHA256 keyed with server pepper + salt), compared via `crypto.timingSafeEqual`.
     - TTL = `10 minutes`, `maxAttempts = 5`, `resendCooldown = 60 seconds`, `maxResends = 5`.
   - **Verification & Resend Endpoints**:
     - `POST /api/v1/auth/verify-challenge` (`{ challengeId, code }`): inside a Prisma `$transaction`, verifies challenge exists, `consumedAt === null`, `expiresAt > now`, `attempts < maxAttempts`; checks OTP hash in constant time. On mismatch, increments `attempts`. On match, executes conditional `updateMany({ where: { id, consumedAt: null }, data: { consumedAt: now } })` (prevents TOCTOU race), sets `User.emailVerifiedAt ??= now`, and issues access + refresh tokens.
     - `POST /api/v1/auth/resend-challenge` (`{ challengeId }`): enforces 60s cooldown (`now - lastSentAt >= 60_000`) and `resendCount < 5`; rotates `otpHash`, `salt`, `expiresAt`, increments `resendCount`, updates `lastSentAt`, and dispatches email.
     - `POST /api/v1/auth/logout-all` (`@UseGuards(JwtAuthGuard)`): sets `revokedAt = new Date()` on all active `RefreshToken` rows for `userId` and returns `204 No Content`.
3. **Refresh Token Client Binding**:
   - `AuthController` extracts client IP (`req.ip`) and `User-Agent` header and passes derived SHA-256 hashes (`hashClientSignal(raw, serverSalt)`) to `AuthService.generateTokens`, persisting `ipHash` and `userAgentHash` on `RefreshToken` without storing raw PII.
4. **Strict JWT Claims (`AuthModule` & `JwtStrategy`)**:
   - `JwtModule.registerAsync`: `signOptions` adds `issuer: config.get('JWT_ISSUER') || 'nutriai-os-api'`, `audience: config.get('JWT_AUDIENCE') || 'nutriai-os-web'`, `algorithm: 'HS256'`, `expiresIn: '15m'`.
   - `AuthService.generateTokens`: adds `jwtid: crypto.randomUUID()` (`jti` claim) to every signed access token.
   - `JwtStrategy`: configures Passport `issuer`, `audience`, `algorithms: ['HS256']`, and in `validate(payload)` requires non-empty `payload.sub`, `payload.email`, and `payload.jti`.

### 4.2 `WearablesModule` (`WearablesService.syncGoogleFitSteps` & Takeout Mapper)

1. **Provider Registry (`wearable-crypto-and-csv.ts`)**:
   - Add `GOOGLE_FIT` entry to `WEARABLE_PROVIDER_CAPABILITIES` (`nativeBridgeRequired: false`, `supportedStreams: ['STEPS']`).
   - Add `decryptWearableToken(ciphertext: string): string` inverting the `v1:<iv_b64>:<tag_b64>:<cipher_b64>` AES-256-GCM envelope using `getWearableEncryptionKey()`.
2. **Google Fit OAuth Token Lifecycle & Step Sync (`WearablesService`)**:
   - `connectGoogleFit(userId, dto)`: encrypts `accessToken` -> `accessTokenEnc` and `refreshToken` -> `refreshTokenEnc` using `encryptWearableToken()`, computes `tokenExpiresAt = new Date(Date.now() + expiresIn * 1000)`, upserts `WearableConnection` (`provider: GOOGLE_FIT`, `status: CONNECTED`, `scopes: ['STEPS']`).
   - `syncGoogleFitSteps(userId, dto: { startDate?: string; endDate?: string })`:
     1. Loads `WearableConnection` (`userId_provider: { userId, provider: GOOGLE_FIT }`), rejecting if missing (`404`) or `PAUSED` (`409`).
     2. Decrypts `accessTokenEnc`. If `tokenExpiresAt <= now + 60_000`, decrypts `refreshTokenEnc` and calls `https://oauth2.googleapis.com/token` (`grant_type=refresh_token`, 10s timeout), then persists updated `accessTokenEnc` and `tokenExpiresAt` (plus rotated `refreshTokenEnc` if returned).
     3. Calls `POST https://www.googleapis.com/fitness/v1/users/me/dataset:aggregate` with:
        ```json
        {
          "aggregateBy": [{ "dataTypeName": "com.google.step_count.delta" }],
          "bucketByTime": { "durationMillis": 86400000 },
          "startTimeMillis": "<startOfDayMs>",
          "endTimeMillis": "<endOfDayMs>"
        }
        ```
        Enforces 10s `AbortSignal.timeout(10_000)` and 1 jittered retry on HTTP 502/503/504 (and 1 automatic token refresh retry on HTTP 401).
     4. For each daily bucket, computes UTC `YYYY-MM-DD`, sums `intVal` step points, generates deterministic `externalHash = gfit:<YYYY-MM-DD>:<steps>`, and invokes `ActivityService.upsertDailyActivity(userId, { date, steps, source, externalHash, notes: 'WEARABLE_SYNC' })`.
     5. Records a `WearableSyncLog` (`provider: GOOGLE_FIT`, `importFormat: 'API_SYNC'`) and updates `lastSyncedAt` / `lastSyncStatus`.
3. **Google Takeout / Fit CSV Mapper (`wearable-crypto-and-csv.ts`)**:
   - Extend `parseWearableCsvPayload` (or add a header-normalizing adapter `normalizeGoogleTakeoutHeaders`) to recognize Google Fit Takeout exports (`Date`, `Step count`, `Distance (m)`, `Move Minutes count`, `Calories (kcal)`) alongside existing normalized CSV headers, converting meters to `distanceKm = meters / 1000` and sanitizing all text cells against CSV formula injection (`^[=+\-@]`).

### 4.3 `AiModule` (`FoodAnalysisVerifier` & `GeminiProvider`)

1. **`GeminiProvider` Structured Vision (`backend/src/ai/providers/gemini.provider.ts`)**:
   - Extend `VisionAnalysisOptions` and `GenerateStructuredTextOptions` with optional `temperature?: number`.
   - In `GeminiProvider.analyzeImage` and `generateStructuredText`, forward `temperature: options.temperature ?? 0.1` inside `config` alongside `responseMimeType: 'application/json'` and `responseSchema: options.jsonSchema`.
   - Define `MEAL_ANALYSIS_RESPONSE_SCHEMA` in `backend/src/ai/domain/meal-analysis-schema.ts` enforcing strict types and required keys (`mealName`, `mealType`, `foods[]`, `totalCalories`, `totalProtein`, `totalCarbs`, `totalFat`, `confidence`, `assumptions[]`).
2. **Optional Dish Hint (`AiController` & `AiService`)**:
   - `POST /api/v1/ai/nutrition/analyze-meal` accepts optional `dishHint` in `multipart/form-data` (`@Body('dishHint')`, trimmed, stripped of control characters, max 120 chars).
   - Passed solely inside `buildUntrustedPrompt(..., { untrustedDishHint: cleanHint })` with explicit `systemInstruction` isolation so user text never overrides nutritional safety rules.
3. **`FoodAnalysisVerifier` Domain Service (`backend/src/ai/domain/food-analysis-verifier.ts`)**:
   - Pure, deterministic verification service invoked by `AiService.analyzeMealPhoto`:
     - **Catalog Reconciliation**: matches each detected item against `FoodCatalogItem` (`name`, `aliases`) to populate `catalogItemId`, `catalogMatched: boolean`, and cross-checks profile `allergies` (`allergenWarnings[]`).
     - **Atwater Energy Consistency Check**: for each food and meal total, computes `expectedKcal = 4 * protein + 4 * carbs + 9 * fat`. Calculates relative drift `|reported - expected| / max(expected, 1)`. Sets `atwaterVerified = true` when within `max(35 kcal, 20%)`; otherwise appends a clear entry to `verificationWarnings[]` (e.g., `"Reported calories (620 kcal) diverge from Atwater macro estimate (410 kcal) — verify portion weight."`) and clamps impossible outliers.
     - **Mock Fallback Transparency**: sets `isMockFallback = (modelName.startsWith('mock') || this.llmProvider.constructor.name === 'MockLlmProvider')` on `MealAnalysisResponseDto` so the UI never presents simulated demo output as live Gemini Vision analysis.

### 4.4 `NotificationsModule` (`NotificationsService`)

1. **DTO & Preference Extensions (`notifications.dto.ts` & `notifications.service.ts`)**:
   - Add `sleepReminderEnabled?: boolean`, `sleepBedtime?: string` (`HHMM_REGEX`), `wakeAlarmEnabled?: boolean`, `wakeAlarmTime?: string` (`HHMM_REGEX`), `sleepAlarmTone?: SleepAlarmTone`, `snoozeMinutes?: number` (`@IsInt()`, `@Min(5)`, `@Max(60)`).
   - Include all 6 fields in `getPreferences` and `updatePreferences` upsert responses.
2. **Sleep/Wake Dispatch Templates (`domain/push-security.ts`)**:
   - Extend `NotificationPresetType` with `'SLEEP_BEDTIME' | 'WAKE_UP_ALARM'` and update `TestDispatchDto` `@IsIn([...])`.
   - `SLEEP_BEDTIME`: `{ title: 'Wind-Down Bedtime Reminder', body: 'Target bedtime reached — protect your recovery sleep window.', tag: 'nutriai-sleep-bedtime', url: '/progress' }`.
   - `WAKE_UP_ALARM`: `{ title: 'Wake-Up Recovery Check-In', body: 'Good morning — dismiss alarm or log last night’s sleep.', tag: 'nutriai-wake-alarm', url: '/progress' }`.

### 4.5 `main.ts` Security & Proxy Alignment

- Configure `expressInstance.set('trust proxy', 1)` when `TRUST_PROXY === 'true'` so `req.ip` reflects the true client IP for rate limiting and `ipHash` derivation.
- Add `Cross-Origin-Resource-Policy: same-site` and `Cross-Origin-Opener-Policy: same-origin-allow-popups` (preserving Google OAuth popup/redirect compatibility while isolating cross-origin browsing contexts).

---

## 5. Web PWA & BFF Architecture (`web-app/`)

### 5.1 Strict CSP & Security Headers (`web-app/next.config.ts`)

`next.config.ts` adds `async headers()` applying to `/(.*)` with a strict Content Security Policy and hardened transport headers:

```ts
// Conceptual header policy for web-app/next.config.ts
const cspDirectives = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'", // Next.js App Router hydration scripts; add 'unsafe-eval' ONLY when NODE_ENV !== 'production'
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data: https:",
  "font-src 'self' data:",
  "connect-src 'self' https://accounts.google.com https://oauth2.googleapis.com",
  "media-src 'none'", // Web Audio API synthesis requires zero media URL fetches
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isProd ? ['upgrade-insecure-requests'] : []),
].join('; ');
```

Additional response headers on `/(.*)`:
- `Content-Security-Policy`: `cspDirectives`
- `X-Frame-Options`: `DENY`
- `X-Content-Type-Options`: `nosniff`
- `Referrer-Policy`: `strict-origin-when-cross-origin`
- `Permissions-Policy`: `camera=(self), microphone=(self), geolocation=()` (scoped to self for meal photo capture & voice meal logging)
- `Strict-Transport-Security`: `max-age=31536000; includeSubDomains` (production only)

### 5.2 Auth Challenge BFF & `/verify-auth` Page

- **Signed Challenge Cookie (`nutriai_auth_challenge`)**:
  - Helpers in `web-app/src/lib/server/bff.ts`: `signAuthChallengeCookie(payload)` & `verifyAuthChallengeCookie(raw)` using HMAC-SHA256 (`OAUTH_STATE_SECRET || JWT_ACCESS_SECRET`), `httpOnly: true`, `sameSite: 'lax'`, `path: '/api/auth'`, `maxAge: 600`.
  - Payload: `{ challengeId, purpose, email, isNewUser, expiresAt }`.
- **BFF Route Contracts**:
  - `POST /api/auth/login` & `POST /api/auth/register`: if backend returns `challengeRequired: true`, attach `nutriai_auth_challenge` cookie and return `{ challengeRequired: true, purpose, maskedEmail, expiresAt, resendCooldownSeconds }` (do **not** attach session cookies yet). Keep backwards-compatible branch only if backend returns direct tokens in legacy test mode.
  - `GET /api/auth/google/callback`: on `challengeRequired: true`, attach `nutriai_auth_challenge` (storing `returnTo` as well) and `302` redirect to `/verify-auth`.
  - `POST /api/auth/verify` (`{ code: /^\d{6}$/ }`): CSRF check -> verify `nutriai_auth_challenge` cookie -> call backend `/api/v1/auth/verify-challenge` -> clear `nutriai_auth_challenge` -> attach `nutriai_access_token`, `nutriai_refresh_token`, `nutriai_user_profile` cookies -> return `{ authenticated: true, user, isNewUser, redirectTo }`.
  - `POST /api/auth/resend`: CSRF check -> verify `nutriai_auth_challenge` cookie -> call backend `/api/v1/auth/resend-challenge` -> refresh `nutriai_auth_challenge` expiry -> return `{ sent: true, expiresAt, resendCooldownSeconds }`.
  - `POST /api/auth/logout-all`: CSRF check -> forward Bearer access token to backend `/api/v1/auth/logout-all` -> clear all auth cookies -> return `{ loggedOutAll: true }`.
- **`/verify-auth` Page (`web-app/src/app/verify-auth/page.tsx`)**:
  - Accessible 6-digit numeric OTP input (`inputMode="numeric"`, `autoComplete="one-time-code"`), purpose-aware banner (`EMAIL_REGISTER`, `EMAIL_LOGIN`, `GOOGLE_SIGNUP`, `GOOGLE_SIGNIN`), live expiry countdown, 60s resend cooldown button, remaining-attempts feedback, and clean fallback link back to `/login`.

### 5.3 Google Fit BFF & 1-Tap Step Sync (`/progress` & `/settings`)

- `GET /api/auth/google-fit/status`: authenticated check returning `{ oauthConfigured, connected, status, lastSyncedAt, lastSyncStatus }` by combining `getGoogleOAuthConfig()` with backend `GET /api/v1/wearables/connections`.
- `GET /api/auth/google-fit`: validates authenticated session cookie -> creates PKCE pair + HMAC-signed `nutriai_gfit_oauth_tx` cookie (`path: '/api/auth/google-fit'`, `maxAge: 600`) -> redirects to Google OAuth2 with `scope=https://www.googleapis.com/auth/fitness.activity.read`, `access_type=offline`, `prompt=consent`.
- `GET /api/auth/google-fit/callback`: verifies `nutriai_gfit_oauth_tx` cookie + `state` -> exchanges `code` for Google OAuth tokens -> posts encrypted-at-rest payload to backend `POST /api/v1/wearables/google-fit/connect` using user's BFF session Bearer token -> clears `nutriai_gfit_oauth_tx` -> redirects to `returnTo` (`/settings` or `/progress`).
- **`/progress` & `/settings` UI**:
  - 1-tap **"Connect Google Fit"** (navigates to `/api/auth/google-fit?next=...`) and **"Sync Today's Steps"** button (`POST /api/proxy/wearables/google-fit/sync`) with loading/success/error states, last-synced timestamp, and automatic React Query invalidation (`['activity']`, `['wearables', 'connections']`).

### 5.4 `SleepAlarmManager`, `NotificationPreferencesPanel` & `sw.js`

- **`SleepAlarmManager` (`web-app/src/components/notifications/SleepAlarmManager.tsx`)**:
  - Mounted globally inside `AppShell` (only active when user is authenticated).
  - Reads `useNotificationPreferencesQuery(isAuthenticated)`.
  - Polls local wall-clock time in `prefs.timezone` every 15s using `Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })`.
  - Uses `localStorage` deduplication key (`nutriai_alarm_ack:<YYYY-MM-DD>:<BEDTIME|WAKE>`) and snooze timestamp (`nutriai_alarm_snooze_until`) so alarms fire once per scheduled window or after snooze elapses.
  - **Web Audio Synthesizer (`web-app/src/lib/audio/sleep-alarm-synth.ts`)**:
    - `GENTLE_CHIME`: soft ascending C5–E5–G5–B5 sine chord envelope with low gain (`0.12`).
    - `SOFT_BELL`: warm 440Hz/880Hz decaying bell pulse.
    - `VIBRATE_ONLY`: invokes `navigator.vibrate?.([250, 120, 250])` without audio oscillator output.
  - **Alarm Modal**: accessible dialog (`role="alertdialog"`, Escape/focus-managed) offering **Snooze (+`snoozeMinutes`m)**, **Dismiss**, and **Log Sleep** (calculates `sleepHours` from `sleepBedtime` -> `wakeAlarmTime` and submits `PUT /api/proxy/recovery/daily` with editable quality/hours).
- **`NotificationPreferencesPanel`**:
  - Adds Sleep & Wake Alarm section: `sleepReminderEnabled` toggle + `sleepBedtime` (`HH:mm`), `wakeAlarmEnabled` toggle + `wakeAlarmTime` (`HH:mm`), `sleepAlarmTone` selector (`GENTLE_CHIME`, `SOFT_BELL`, `VIBRATE_ONLY`), `snoozeMinutes` selector (`5`, `10`, `15`, `30`), and **"Preview Sound"** button (explicitly unlocks browser `AudioContext` on user gesture).
- **Service Worker (`web-app/public/sw.js`)**:
  - Bump `CACHE_NAME = 'nutriai-os-shell-v3'`.
  - Add `/verify-auth` to `ALLOWED_NOTIFICATION_ROUTES` if needed or keep protected routes (`'/', '/nutrition', '/workout', '/progress', '/coach', '/settings'`).
  - On `push` for `nutriai-wake-alarm` / `nutriai-sleep-bedtime`, attach notification `actions`: `snooze`, `log-sleep`, `dismiss` (`requireInteraction: true` for `nutriai-wake-alarm`).
  - On `notificationclick`, inspect `event.action`:
    - `'dismiss'` -> close notification only.
    - `'snooze'` -> focus/open client and `postMessage({ type: 'NUTRIAI_ALARM_SNOOZE' })`.
    - `'log-sleep'` -> focus/open `/progress?logSleep=1`.

### 5.5 `MealPhotoScanDrawer` Enhancements

- Optional **Dish Hint** text input (`maxLength={120}`, placeholder e.g. `"2 chapatis with paneer bhurji"`) appended to `FormData` as `dishHint`.
- **`isMockFallback` Transparency Banner**: when `res.isMockFallback === true`, displays a high-contrast warning badge (`"Simulated Demo Estimate — Live Gemini Vision Key Not Active"`) so users never confuse mock stubs with real vision analysis.
- **Verification Badges**:
  - Meal-level **Atwater Verified** (`res.atwaterVerified`) or warning callout displaying `res.verificationWarnings[]`.
  - Per-item **Catalog Matched** indicator when `item.catalogItemId !== null`.

---

## 6. Architecture Decision Records (`ADRs 033–038`)

### ADR-033: Two-Step OTP Challenge, Account Lockout & Strict JWT Claims
- **Status:** Accepted
- **Context:** Direct single-step login/registration and Google OAuth immediately issued long-lived session tokens without verifying mailbox ownership on local registration, lacked brute-force lockout, did not bind refresh tokens to client signals, and omitted `iss`/`aud`/`jti` JWT claims.
- **Options Considered:**
  1. *Magic link emails only* — higher friction across mobile PWA / standalone home-screen web apps (opens external browser instead of standalone PWA context).
  2. *6-digit OTP Challenge + HttpOnly HMAC BFF Cookie + Strict JWT Claims* — stays inside the PWA window, works identically for Email and Google flows, and enforces single-use atomic verification.
- **Decision:** Adopt Option 2 (`AuthVerificationChallenge`, `User.emailVerifiedAt`/`failedLoginAttempts`/`lockedUntil`, `RefreshToken.ipHash`/`userAgentHash`, `nutriai_auth_challenge` cookie, `iss`/`aud`/`jti` JWT validation, and `/auth/logout-all`).
- **Trade-offs & Consequences:**
  - *Positive:* Neutralizes credential stuffing, prevents unverified account enumeration/takeover, enables multi-device revocation (`logout-all`), and enforces strict JWT audience/issuer boundaries.
  - *Negative:* Adds one extra verification step (`~15s` UX latency) during sign-in/sign-up; requires reliable email delivery or safe dev fallback.
  - *Revisit Trigger:* Introduction of WebAuthn/Passkeys in Phase 10+ (may allow passkey assertion to satisfy 2nd factor).

### ADR-034: Pluggable `EmailModule` (`EmailDeliveryService`) Inside the Modular Monolith
- **Status:** Accepted
- **Context:** OTP verification requires sending transactional emails without coupling `AuthService` to a single vendor SDK or breaking local/CI tests where SMTP credentials are absent.
- **Options Considered:**
  1. *External standalone email microservice* — violates Monolith-First rule and adds unnecessary network hops/deployment overhead.
  2. *NestJS `EmailModule` with `EMAIL_TRANSPORT` port/adapter* — clean Hexagonal boundary inside the existing monolith.
- **Decision:** Implement `EmailModule` exporting `EmailDeliveryService` backed by an `EMAIL_TRANSPORT` provider (SMTP/Resend in production, safe redacted fallback in dev/test).
- **Trade-offs & Consequences:**
  - *Positive:* Zero external infrastructure dependency in local/CI test suites; vendor-swappable without touching `AuthService`.
  - *Negative:* Synchronous send adds ~150–400ms to challenge creation until an async queue is needed.
  - *Revisit Trigger:* Email volume exceeding `100 emails/min` or need for dead-letter retry queues.

### ADR-035: Direct Google Fit REST Step Sync via AES-256-GCM Encrypted OAuth Tokens
- **Status:** Accepted
- **Context:** Browser PWAs cannot access native Android Health Connect or iOS HealthKit IPC directly, creating friction for Android/WearOS users who already sync steps to Google Fit cloud.
- **Options Considered:**
  1. *Manual CSV/JSON Takeout import only* — high daily friction, poor adherence.
  2. *Server-side Google Fit REST `dataset:aggregate` with BFF PKCE OAuth + AES-256-GCM encrypted token persistence + Takeout CSV mapper fallback* — provides 1-tap sync while preserving manual Takeout fallback.
- **Decision:** Add `WearableProvider.GOOGLE_FIT`, `WearableConnection.refreshTokenEnc` / `tokenExpiresAt`, `WearablesService.syncGoogleFitSteps`, Google Fit PKCE BFF routes, and Takeout CSV support.
- **Trade-offs & Consequences:**
  - *Positive:* Seamless 1-tap step ingestion into `ActivityService.upsertDailyActivity` with automatic hash deduplication and zero client token exposure.
  - *Negative:* Requires Google Cloud OAuth verification for `fitness.activity.read` in production and depends on Google Fit REST deprecation timelines (Health Connect migration path preserved via `HEALTH_CONNECT` provider).
  - *Revisit Trigger:* Google Fit REST API deprecation (expected transition toward Health Connect cloud/mobile bridge).

### ADR-036: Client-Scheduled Sleep/Wake Alarms with Web Audio Synthesis & SW Actions
- **Status:** Accepted
- **Context:** Users need bedtime reminders and wake-up alarms with snooze and direct sleep logging without relying on heavy external MP3 assets (blocked or brittle offline and under strict CSP) or guaranteed background Web Push timing.
- **Options Considered:**
  1. *Server cron Web Push only* — push delivery latency/battery optimization on mobile OSes cannot guarantee exact wake-up alarm precision, and lacks rich local tone synthesis.
  2. *Hybrid `SleepAlarmManager` + Web Audio API Synthesizer + `NotificationPreference` persistence + `sw.js` alarm actions* — works offline in open PWA and integrates with Web Push templates (`SLEEP_BEDTIME`, `WAKE_UP_ALARM`).
- **Decision:** Persist sleep/wake preferences in `NotificationPreference` (`SleepAlarmTone`), schedule locally in `SleepAlarmManager` using Web Audio API synthesis, and support `SLEEP_BEDTIME` / `WAKE_UP_ALARM` push actions in `sw.js`.
- **Trade-offs & Consequences:**
  - *Positive:* Zero audio asset downloads (`media-src 'none'` compliant), offline resilience, direct 1-tap "Log Sleep" into `RecoveryService`.
  - *Negative:* Browsers restrict `AudioContext` autoplay until a prior user gesture (mitigated via "Preview Sound" unlock and `VIBRATE_ONLY` / visual modal fallback).
  - *Revisit Trigger:* Native Capacitor/React Native wrapper introduction requiring OS-native `AlarmManager` / `UNNotificationSound`.

### ADR-037: Deterministic `FoodAnalysisVerifier` & Structured Gemini `responseSchema`
- **Status:** Accepted
- **Context:** Unconstrained vision LLM outputs can drift in JSON shape, inflate or misalign calories relative to macronutrients, and previously did not indicate to users when `MockLlmProvider` was active.
- **Options Considered:**
  1. *Prompt-only JSON instructions* — brittle parsing and hallucinated macro/calorie mismatches.
  2. *Gemini `responseSchema` + `temperature: 0.1` + `FoodAnalysisVerifier` (catalog match + Atwater 4/4/9 check) + `isMockFallback` flag* — deterministic structure, nutrition math verification, and full transparency.
- **Decision:** Enforce `responseSchema` and `temperature: 0.1` in `GeminiProvider`, add optional sanitized `dishHint`, validate results through `FoodAnalysisVerifier`, and expose `isMockFallback` to `MealPhotoScanDrawer`.
- **Trade-offs & Consequences:**
  - *Positive:* Eliminates malformed JSON failures, catches macro/calorie inconsistencies before logging, and guarantees honest AI vs mock disclosure.
  - *Negative:* Strict `responseSchema` slightly constrains creative explanatory fields (mitigated by preserving `assumptions[]`).
  - *Revisit Trigger:* Addition of multi-model vision ensemble or barcode-assisted hybrid frame scanning.

### ADR-038: Strict Next.js Content Security Policy (CSP) & BFF Security Headers
- **Status:** Accepted
- **Context:** `web-app/next.config.ts` previously emitted no `Content-Security-Policy` or clickjacking/MIME-sniffing headers at the Next.js edge, relying solely on backend Express headers.
- **Options Considered:**
  1. *Rely on reverse-proxy/CDN headers only* — inconsistent across local dev, preview deployments, and self-hosted Docker runs.
  2. *Declarative `headers()` in `web-app/next.config.ts`* — enforces identical security posture across every Next.js environment.
- **Decision:** Enforce strict CSP, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, and production HSTS in `web-app/next.config.ts`.
- **Trade-offs & Consequences:**
  - *Positive:* Defense-in-depth against XSS, clickjacking, MIME confusion, and unauthorized camera/mic/data exfiltration.
  - *Negative:* Any new third-party script or external API origin must be explicitly allowlisted in `next.config.ts`.
  - *Revisit Trigger:* Adoption of per-request cryptographic nonces in Next.js middleware to remove `'unsafe-inline'` from `script-src`.

---

## 7. 5-Point Technology Gate & Verification Checklist

1. **Monolith-First Compliance:** Passed — all new capabilities (`EmailModule`, `FoodAnalysisVerifier`, `syncGoogleFitSteps`, `AuthVerificationChallenge`, `SleepAlarmManager`) extend existing modular monolith boundaries with zero premature microservices.
2. **Explicit Interface Contracts:** Passed — `WearablesModule` interacts with `ActivityModule` solely through `ActivityService.upsertDailyActivity`; `AuthModule` interacts with `EmailModule` via `EmailDeliveryService`; `web-app` communicates with `backend` solely through BFF routes.
3. **Resilience by Design:** Passed — external calls (SMTP/Resend, Google OAuth, Google Fitness REST, Gemini Vision) define explicit timeouts (`8s–10s`), bounded retries, and safe fallbacks (`isMockFallback`, `IN_APP_FALLBACK`).
4. **Zero-Secrets & Least Privilege:** Passed — OTPs hashed with per-challenge CSPRNG salt, Google Fit tokens encrypted via AES-256-GCM, BFF challenge state signed via HMAC-SHA256 in HttpOnly cookies, and strict CSP enforced at edge.
5. **Downstream Handoff Targets:**
   - **Database Agent:** Apply additive schema & SQL migration (`backend/prisma/schema.prisma` + `migration.sql`).
   - **Backend Agent:** Implement `EmailModule`, `AuthService` 2-step OTP + lockout + strict JWT, `WearablesService.syncGoogleFitSteps` + CSV mapper, `GeminiProvider` + `FoodAnalysisVerifier`, `NotificationsService` sleep/wake fields, and `main.ts` headers.
   - **Frontend / BFF Agent:** Implement `next.config.ts` CSP headers, `/api/auth/verify`, `/resend`, `/logout-all`, `/verify-auth`, `/api/auth/google-fit/*`, `/progress` + `/settings` 1-tap sync, `SleepAlarmManager`, `NotificationPreferencesPanel`, `sw.js`, and `MealPhotoScanDrawer`.
   - **QA / Security Agent:** Execute unit/integration tests for OTP brute-force lockout, token reuse/logout-all, AES-256-GCM roundtrip, Atwater verification math, and CSP header assertions.
