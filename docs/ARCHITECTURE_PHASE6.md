# NutriAI OS â€” Phase 6 System Architecture Specification (Multimodal Food Recognition, Voice Logging, Barcode Lookup, Web Push & Wearable Connectors)

**Document ID:** `ARCH-NUTRIAI-PHASE6-001`  
**Status:** Approved for Gate A / B Implementation  
**Topology:** Modular Monolith (NestJS 11 + Next.js 16.4.6 BFF PWA + PostgreSQL via Prisma 6.19.3)  
**Scope:** Multimodal Meal Photo Recognition UI & Hardening (`AiModule`), Natural-Language Voice Meal & Coach Logging (`AiModule` + Web Speech API), Barcode Scanning & Accessible Numeric Fallback (`FoodsModule`), VAPID Web Push & In-App Notification Preferences (`NotificationsModule`), and Honest PWA Wearable Sync Bridge (`WearablesModule` -> `ActivityService` + `ProgressService`).  
**Compatibility:** Strictly additive over Phases 0â€“5 (`docs/ARCHITECTURE_PHASE1.md` .. `docs/ARCHITECTURE_PHASE5.md`). Zero breaking changes to existing database tables, columns, or `/api/v1/*` contracts across `backend/`, `web-app/`, and `nutriai_os/`.

---

## 1. Executive Summary & Architectural Governance

Phase 6 extends NutriAI OS with **frictionless multimodal capture and background engagement** inside the existing NestJS modular monolith and Next.js BFF PWA:

1. **Multimodal Food Photo Recognition Hardening & Staging (`AiModule` + `/nutrition`):** Hardens `POST /api/v1/ai/nutrition/analyze-meal` at the Multer transport layer (`5 MB` strict cap), validates image magic bytes, strips EXIF/GPS/embedded metadata buffers before upstream LLM vision forwarding, matches recognized foods against `FoodCatalogItem` when available, and enforces **human-in-the-loop staging** before calling `POST /api/v1/nutrition/meals`.
2. **Voice Meal Parsing & Coach Dictation (`AiModule` + `/nutrition` + `/coach`):** Introduces `POST /api/v1/ai/nutrition/parse-voice-text` using `AiTaskType = 'VOICE_PARSE'`, wrapping transcripts inside `UNTRUSTED_USER_DATA_JSON`, grounding matched items against visible `FoodCatalogItem` rows (global + user-owned), and exposing browser Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`) dictation with graceful text-input fallback on `/nutrition` and `/coach`.
3. **Barcode Lookup & Custom-Food Fallback (`FoodsModule` + `/nutrition`):** Adds `GET /api/v1/foods/barcode/:code` with normalized GTIN/EAN/UPC matching against `FoodCatalogItem.barcode`, returning `matched: true` with catalog item + default servings or deterministic `404` / structured `matched: false` miss metadata enabling immediate 1-click custom food creation (`POST /api/v1/foods/custom`). Frontend pairs native `BarcodeDetector` camera scanning with an accessible numeric input fallback.
4. **Web Push Notifications & Preferences (`NotificationsModule` + `sw.js` + `/settings`):** Adds user-configurable reminder preferences (`NotificationPreference`), hashed-endpoint push subscriptions (`PushSubscription`), pure-Node RFC 8291/8292 VAPID Web Push delivery with graceful degradation when `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` are unset, and hardened `push` / `notificationclick` Service Worker handlers restricted to relative same-origin routes.
5. **Honest PWA Wearable Bridge (`WearablesModule` + `/settings` + `/progress`):** Provides normalized `WearableConnection` management and validated JSON/CSV activity/cardio/weight import (`POST /api/v1/wearables/import`) that strictly delegates persistence, canonical bounds, hash deduplication, and temporal overlap detection to Phase 4 `ActivityService` and `ProgressService`, recording an auditable `WearableSyncLog`.

### 1.1 Monolith-First & Bounded-Context Justification
- **Monolith-First Compliance:** Peak expected write concurrency remains `< 500 writes/sec`, and wearable imports, meal staging, and notification preference updates rely on local ACID transactions (`prisma.$transaction`) and shared domain invariants (`ActivityService`, `ProgressService`, `FoodsService`, `IdempotencyService`). Extracting microservices at this stage would introduce distributed transaction complexity and duplicated validation without scale justification.
- **Explicit Module Boundaries:**
  - `WearablesModule` MUST NOT write directly to `DailyActivityLog`, `CardioSession`, or `WeightLog`; it MUST invoke `ActivityService.upsertDailyActivity`, `ActivityService.logCardioSession`, and `ProgressService.logWeight`.
  - `AiModule` MUST NOT auto-create `Meal` or `Food` rows from `analyze-meal` or `parse-voice-text` responses; persistence occurs only after explicit user review via `NutritionController`.
  - `NotificationsModule` owns `NotificationPreference` and `PushSubscription`; cross-module reminders (if triggered by scheduled/manual dispatch) invoke `NotificationsService` public interfaces only.

### 1.2 Cross-Cutting Quality & Security Invariants
- **Zero-Trust Ownership (BOLA/IDOR Prevention):** All Phase 6 controllers (`FoodsController`, `AiController`, `NotificationsController`, `WearablesController`) enforce `JwtAuthGuard` and `UserThrottlerGuard`, derive `userId` exclusively from `@CurrentUser('id')`, validate UUID params with `ParseUUIDPipe`, and scope all Prisma reads/updates/deletes by `userId`.
- **No Secrets in DTOs or Logs:** `WearableConnection.accessTokenEnc` (AES-256-GCM encrypted at rest if configured) is **strictly omitted** from all Prisma `select` projections and API response DTOs. `PushSubscription.p256dh` and `auth` keys are write-only from API consumers; list endpoints return masked endpoint previews and `endpointHash` only.
- **Image Privacy & Upload Defense-in-Depth:** Meal vision uploads enforce both Next.js BFF `6 MB` ceiling (`MAX_BFF_BODY_BYTES`) and NestJS `FileInterceptor` `5 MB` limit (`MAX_MEAL_PHOTO_BYTES = 5 * 1024 * 1024`), verify JPEG/PNG/WebP magic bytes, and strip EXIF/APPn/tEXt/XMP metadata **prior** to calling `LlmProvider.analyzeImage`.
- **Epistemic Honesty:** AI meal vision and voice parser responses explicitly tag estimates (`isEstimate: true`, per-item `confidence` in `[0, 1]`, `catalogMatchType: 'CATALOG_MATCHED' | 'AI_ESTIMATE'`), never fabricate barcode nutrition when a barcode is absent, and surface honest wearable import counters (`imported`, `deduped`, `overlapped`, `failed`).

---

## 2. Architecture Decision Records (`ADR-020` .. `ADR-023`)

### ADR-020: Human-in-the-Loop Staging for Multimodal Meal Vision & Voice Parsing
- **Status:** `accepted`
- **Context:** Multimodal food photo analysis (`analyze-meal`) and natural-language voice transcripts (`parse-voice-text`) are probabilistic estimations prone to portion ambiguity, hidden cooking oils, and regional dish misidentification. Additionally, raw smartphone meal photos carry sensitive EXIF metadata (GPS coordinates, device serials, timestamps) that must never leak to third-party vision APIs.
- **Decision:**
  1. **Zero Auto-Logging:** `POST /api/v1/ai/nutrition/analyze-meal` and `POST /api/v1/ai/nutrition/parse-voice-text` are **strictly read/estimate-only staging endpoints**. Neither endpoint mutates `Meal`, `Food`, or `DailyNutrition`. Users review, edit servings/macros, or discard staged items in the `/nutrition` UI before explicitly submitting `POST /api/v1/nutrition/meals`.
  2. **Upload & EXIF Sanitization Gate:** Harden `AiController.analyzeMealPhoto` with `FileInterceptor('image', { limits: { fileSize: 5 * 1024 * 1024, files: 1 } })`. Reuse the Phase 4 byte-level image sanitizer (`sanitizeAndStripProgressImage` refactored into `backend/src/common/utils/image-sanitizer.ts` and re-exported by `progress/domain/image-sanitizer.ts`) inside `AiService.analyzeMealPhoto` to verify JPEG/PNG/WebP magic bytes and strip EXIF/metadata chunks **before** passing `cleanBuffer` to `LlmProvider.analyzeImage`.
  3. **Prompt-Injection Isolation:** Voice transcripts are truncated (`<= 500` chars), stripped of control characters, and wrapped inside `AiService.buildUntrustedPrompt(..., { untrustedTranscript })`.
- **Consequences:**
  - *Positive:* Eliminates silent calorie/allergen corruption from AI hallucinations; prevents GPS/EXIF PII exfiltration to upstream LLM APIs; reuses proven Phase 4 binary sanitizer with zero new native dependencies (`sharp` not required).
  - *Negative:* Requires an extra user confirmation tap before a meal hits daily totals; deterministic byte-level stripping rejects malformed/corrupted non-standard JPEGs (`400 BadRequestException`).
- **Revisit Trigger:** Revisit if future batch-import or continuous camera stream workflows require server-side temporary staging tables across devices.

### ADR-021: Graceful VAPID Push Degradation & Pure-Node/Configurable Web Push Delivery
- **Status:** `accepted`
- **Context:** NutriAI OS runs in local developer workstations, offline PWA environments, and CI/CD test suites where `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, and `VAPID_SUBJECT` may not be configured, or external push relays (`fcm.googleapis.com`, `updates.push.services.mozilla.com`) are unreachable. Introducing heavy or native-bound push libraries or failing startup when VAPID keys are absent would break local/CI verification.
- **Decision:**
  1. **Configurable `PushTransport` Port:** Define a `PUSH_TRANSPORT` provider token in `NotificationsModule` backed by:
     - `VapidNodePushTransport` (active when `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` are valid base64url P-256 keys and `ENABLE_MOCK_PUSH !== 'true'`): pure-Node implementation using `node:crypto` (ES256 VAPID JWT per RFC 8292 + ECDH `prime256v1` / HKDF-SHA256 / AES-128-GCM payload encryption per RFC 8291) over bounded `fetch` (`timeout: 5000ms`, zero retries on HTTP `404`/`410`).
     - `MockPushTransport` (active automatically when VAPID env vars are unset or `NODE_ENV === 'test'`): logs structured non-secret dispatch telemetry and returns `{ configured: false, deliveredVia: 'IN_APP_FALLBACK', mode: 'DEGRADED_NO_VAPID' }` without throwing.
  2. **Endpoint Validation & Subscription Pruning:** Subscription endpoints must parse as `https:` URLs (excluding private/loopback IPs in production to prevent SSRF via push relay URLs). Endpoints returning HTTP `404` or `410` from a push service are automatically marked `isActive: false` (`revokedAt: now()`).
  3. **Non-Blocking Startup:** `GET /api/v1/notifications/vapid-public-key` returns `{ configured: boolean, publicKey: string | null }` (`200 OK`) so the PWA cleanly disables browser `pushManager.subscribe` while retaining `NotificationPreference` persistence and in-app reminder banners.
- **Consequences:**
  - *Positive:* Zero extra npm dependencies, zero C++ native compile issues on Windows/Linux CI, deterministic offline/unit testability, and SSRF-hardened push dispatch.
  - *Negative:* Custom RFC 8291/8292 crypto helper requires thorough unit test vectors against standard Web Push encryption test cases.
- **Revisit Trigger:** Revisit if multi-worker background notification scheduling (e.g., BullMQ + Redis cron workers) requires `web-push` ecosystem integrations or high-volume APNs/FCM batching.

### ADR-022: Honest PWA Wearable Bridge Architecture
- **Status:** `accepted`
- **Context:** Standard browser PWAs cannot natively invoke Apple HealthKit (`HKHealthStore`) or Android Health Connect SDKs directly in the browser, and third-party vendor OAuth webhooks (Garmin, Fitbit, Strava) require production vendor app approvals and public webhook endpoints unavailable in self-hosted/local deployments. Pretending to perform live background HealthKit sync from a browser tab violates NutriAI OS epistemic honesty.
- **Decision:**
  1. **Honest Connection + Validated File/Payload Bridge:** `WearablesModule` models `WearableConnection` (`APPLE_HEALTH`, `HEALTH_CONNECT`, `GARMIN`, `FITBIT`, `STRAVA`) as an explicit connector profile storing connection status (`CONNECTED | PAUSED | DISCONNECTED`), optional encrypted token placeholder (`accessTokenEnc`, never returned in DTOs), `deviceLabel`, `scopes`, and `lastSyncedAt`.
  2. **Strict Delegation to Phase 4 Engines:** `POST /api/v1/wearables/import` accepts validated JSON (or client-parsed/raw CSV normalized via strict schema limits: max `500` records per batch, `1 MB` payload ceiling) containing daily step summaries, cardio workouts, and weight entries. Each record is normalized to canonical metric units (`kg`, `km`, UTC `YYYY-MM-DD`, ISO timestamps) and delegated **strictly** to `ActivityService.upsertDailyActivity`, `ActivityService.logCardioSession`, and `ProgressService.logWeight`.
  3. **Per-Record Conflict Handling & Audit Trail:** `ConflictException` (`DUPLICATE_ACTIVITY_HASH`, `CARDIO_WINDOW_OVERLAP`) thrown by `ActivityService` is caught per-record, counted as `dedupedCount` or `overlappedCount` (never double-counted), and summarized in `WearableSyncLog` (`status: SUCCESS | PARTIAL | FAILED`).
  4. **Explicit UI Labeling:** `/settings` and `/progress` clearly label the bridge as a **"Wearable Connector & Export Import Bridge"** (supporting Apple Health/Health Connect/Garmin/Fitbit/Strava export JSON/CSV bundles and manual sync trigger), never claiming live background HealthKit polling inside a web browser.
- **Consequences:**
  - *Positive:* 100% consistent calorie deduplication (`includesCardioBurn`, `computeWearableHash`, `detectTemporalOverlap`) and weight bounds (`20â€“400 kg`) via single-source-of-truth Phase 4 services; works identically offline/locally and in production.
  - *Negative:* Automated background cloud-to-cloud OAuth polling is deferred until native mobile (`nutriai_os/`) or verified webhook workers are provisioned.
- **Revisit Trigger:** Revisit when `nutriai_os/` Flutter native HealthKit / Health Connect plugin or approved Strava/Garmin OAuth2 webhook endpoints are activated.

### ADR-023: Dual `BarcodeDetector` + Accessible Numeric Barcode Lookup with Custom-Food Fallback
- **Status:** `accepted`
- **Context:** The Web `BarcodeDetector` API is supported in Chromium/Android browsers but unavailable or restricted in Firefox, desktop Safari, iOS WebViews without camera permissions, or headless/keyboard-only accessibility environments.
- **Decision:**
  1. **Backend Canonical Lookup:** Add `GET /api/v1/foods/barcode/:code` in `FoodsModule` (registered before `:foodItemId/substitutes` to guarantee route precedence). Normalize `:code` by trimming and enforcing `^\d{8,14}$` (rejecting non-numeric / malformed codes with `400`). Query `FoodCatalogItem` visibility-scoped (`createdByUserId: null` OR `createdByUserId: userId`) checking exact `barcode` match plus UPC-A (12-digit) <-> EAN-13 (`0` + 12-digit) equivalence.
  2. **Accessible Dual Frontend UX:** `/nutrition` Barcode Scan drawer detects `typeof window !== 'undefined' && 'BarcodeDetector' in window` + camera availability (`navigator.mediaDevices?.getUserMedia`). If available, offers live camera viewfinder (`ean_13`, `ean_8`, `upc_a`, `upc_e`); **always** renders an accessible, primary-focusable numeric barcode input + quick-lookup form alongside camera scan.
  3. **Deterministic Custom-Food Fallback:** On `404 BARCODE_NOT_FOUND` (or `{ found: false }`), the UI preserves the scanned/entered `barcode` value and opens an inline **"Create Custom Food with this Barcode"** flow calling `POST /api/v1/foods/custom` (with `barcode` attached to `CreateCustomFoodDto` so future scans resolve locally for that user).
- **Consequences:**
  - *Positive:* Full WCAG 2.2 AA accessibility and cross-browser parity without third-party WASM/camera bundle bloat; user-contributed custom foods become immediately scannable on subsequent lookups.
  - *Negative:* Global barcode coverage is limited to seeded Indian/global packaged staples plus user-created custom foods until an external OpenFoodFacts proxy (outside current offline-safe boundary) is optionally added.
- **Revisit Trigger:** Revisit if an opt-in server-side OpenFoodFacts cache-aside adapter is approved in Phase 7.

---

## 3. System Architecture & C4 Diagrams

### 3.1 C4 Level 1 â€” System Context Diagram

```mermaid
flowchart LR
    User["Authenticated Member (Browser / PWA / Mobile)"]
    Camera["Device Camera & Mic (BarcodeDetector / Web Speech API)"]
    WearableExport["Wearable Exports (Apple Health / Health Connect / Garmin / Fitbit / Strava)"]
    NutriAI["NutriAI OS Platform (Next.js BFF + NestJS Modular Monolith)"]
    Gemini["Google Gemini Multimodal & Text API (Optional / Mock Fallback)"]
    PushRelay["Browser Web Push Service (FCM / Mozilla / Apple Push Endpoint)"]
    PG[("PostgreSQL 16 (Prisma ORM)")]

    User -->|"Logs meals, voice, barcodes, preferences, exports"| NutriAI
    Camera -->|"Video frames & speech transcripts (client-side)"| User
    WearableExport -->|"JSON / CSV activity & weight bundles"| User
    NutriAI -->|"HttpOnly BFF -> JWT REST JSON"| PG
    NutriAI -->|"EXIF-stripped image / untrusted JSON prompt (HTTPS)"| Gemini
    NutriAI -->|"RFC 8291/8292 VAPID Web Push (HTTPS)"| PushRelay
    PushRelay -->|"Push event -> sw.js notification"| User
```

### 3.2 C4 Level 2 â€” Container & BFF Security Boundary Diagram

```mermaid
flowchart TD
    subgraph Client["PWA Client (web-app/ Port 3001)"]
        Pages["Pages: /nutrition, /coach, /settings, /progress"]
        SW["Service Worker (public/sw.js): Shell Cache + Push/Click Handler"]
        WebAPIs["Browser APIs: BarcodeDetector, SpeechRecognition, PushManager"]
    end

    subgraph BFF["Next.js 16 BFF (web-app/src/app/api/v1/[...path]/route.ts)"]
        Proxy["CSRF Origin Check + Path Allowlist + HttpOnly Cookie Auth + 6MB Cap + no-store"]
    end

    subgraph API["NestJS 11 Modular Monolith (backend/ Port 3000)"]
        Guards["JwtAuthGuard + UserThrottlerGuard + ValidationPipe"]
        Foods["FoodsModule (GET /foods/barcode/:code, POST /foods/custom)"]
        AI["AiModule (POST /ai/nutrition/analyze-meal, parse-voice-text)"]
        Notif["NotificationsModule (/api/v1/notifications/*)"]
        Wearables["WearablesModule (/api/v1/wearables/*)"]
        Phase4["Phase 4 Engines: ActivityService + ProgressService"]
    end

    DB[("PostgreSQL (nutriai-postgres:5432)")]

    Pages --> WebAPIs
    Pages -->|"Same-origin fetch + cookies"| Proxy
    Proxy -->|"Bearer JWT + arrayBuffer() + x-idempotency-key"| Guards
    Guards --> Foods
    Guards --> AI
    Guards --> Notif
    Guards --> Wearables
    Wearables -->|"Normalized calls + dedup"| Phase4
    Foods --> DB
    AI --> DB
    Notif --> DB
    Phase4 --> DB
    Wearables --> DB
```

### 3.3 Multimodal Staging & Wearable Import Sequences

```mermaid
sequenceDiagram
    actor U as User (/nutrition)
    participant BFF as Next.js BFF (/api/v1/ai/nutrition/analyze-meal)
    participant AI as AiController + AiService
    participant San as ImageSanitizer (EXIF Strip)
    participant LLM as LlmProvider (Gemini / Mock)
    participant Nut as NutritionController

    U->>BFF: Upload meal photo (multipart/form-data <= 5MB)
    BFF->>AI: Forward binary buffer (<= 6MB ceiling) + Bearer JWT
    AI->>AI: FileInterceptor (5MB cap) + assertDailyQuota(userId)
    AI->>San: sanitizeAndStripProgressImage(buffer)
    San-->>AI: cleanBuffer (magic bytes verified, EXIF/GPS stripped)
    AI->>LLM: analyzeImage(cleanBuffer, mimeType)
    LLM-->>AI: Detected foods + macro estimates
    AI-->>U: 200 OK Staged MealAnalysisResponseDto (NOT persisted)
    U->>U: Edit portions / confirm items
    U->>Nut: POST /api/v1/nutrition/meals (explicit user commit)
    Nut-->>U: 201 Created Meal + DailyNutrition updated
```

```mermaid
sequenceDiagram
    actor U as User (/progress or /settings)
    participant W as WearablesController + WearablesService
    participant Act as ActivityService
    participant Prog as ProgressService
    participant DB as PostgreSQL

    U->>W: POST /api/v1/wearables/import (x-idempotency-key, provider, records[])
    W->>DB: Assert/Load WearableConnection (userId, provider)
    loop Each normalized step / cardio / weight record
        alt Daily Steps Record
            W->>Act: upsertDailyActivity(userId, dto)
            Note over Act,W: Catch ConflictException (DUPLICATE_ACTIVITY_HASH) -> dedupedCount++
        else Cardio Workout Record
            W->>Act: logCardioSession(userId, dto)
            Note over Act,W: Catch ConflictException (DUPLICATE_ACTIVITY_HASH / CARDIO_WINDOW_OVERLAP) -> deduped/overlapped++
        else Body Weight Record
            W->>Prog: logWeight(userId, dto)
        end
    end
    W->>DB: Create WearableSyncLog + update WearableConnection.lastSyncedAt
    W-->>U: 200 OK Sync summary (imported, deduped, overlapped, failed, syncLogId)
```

---

## 4. Additive Prisma Schema Extensions (`backend/prisma/schema.prisma`)

All Phase 6 schema additions are **100% additive**. Existing tables (`User`, `FoodCatalogItem`, `DailyActivityLog`, `CardioSession`, `WeightLog`, `AiUsageLog`, `IdempotencyKey`) retain full backward compatibility.

### 4.1 New Enums

```prisma
enum WearableProvider {
  APPLE_HEALTH
  HEALTH_CONNECT
  GARMIN
  FITBIT
  STRAVA
}

enum WearableConnectionStatus {
  CONNECTED
  PAUSED
  DISCONNECTED
}

enum NotificationChannel {
  WEB_PUSH
  IN_APP
}
```

### 4.2 Existing Model Extensions

- **`User` model** (append relations only):
  ```prisma
  notificationPreference NotificationPreference?
  pushSubscriptions      PushSubscription[]
  wearableConnections    WearableConnection[]
  wearableSyncLogs       WearableSyncLog[]
  ```
- **`FoodCatalogItem` model** (preserving existing `barcode String? @unique`; additive index + optional catalog barcode metadata):
  ```prisma
  barcodeSource   String?   // e.g. 'SEED_PACKAGED', 'USER_CUSTOM'
  brandName       String?

  @@index([barcode])
  ```
  > **Note on `FoodCatalogItem.barcode`:** `schema.prisma` already defines `barcode String? @unique`. Adding `@@index([barcode])` and optional `barcodeSource`/`brandName` preserves uniqueness across non-null barcodes while optimizing `GET /api/v1/foods/barcode/:code` lookups. When creating a custom food with a barcode that collides with another user's private custom food (if `barcode` uniqueness is global), `FoodsService.createCustomFood` returns `409 BARCODE_ALREADY_EXISTS` cleanly (or checks visibility before creation); if the global catalog already has that barcode, `FoodsService` surfaces the existing catalog item.

### 4.3 New Models

```prisma
model NotificationPreference {
  id                  String              @id @default(uuid()) @db.Uuid
  userId              String              @unique @db.Uuid
  channel             NotificationChannel @default(WEB_PUSH)
  mealReminders       Boolean             @default(true)
  breakfastTime       String              @default("08:30") // HH:mm 24h local
  lunchTime           String              @default("13:00")
  dinnerTime          String              @default("20:00")
  hydrationReminders  Boolean             @default(true)
  workoutReminders    Boolean             @default(true)
  workoutReminderTime String              @default("18:00")
  weeklyReportAlert   Boolean             @default(true)
  quietHoursEnabled   Boolean             @default(false)
  quietHoursStart     String              @default("22:30")
  quietHoursEnd       String              @default("07:00")
  timezone            String              @default("UTC")
  createdAt           DateTime            @default(now())
  updatedAt           DateTime            @updatedAt

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)
}

model PushSubscription {
  id           String    @id @default(uuid()) @db.Uuid
  userId       String    @db.Uuid
  endpoint     String
  endpointHash String
  p256dh       String
  auth         String
  userAgent    String?
  deviceLabel  String?
  isActive     Boolean   @default(true)
  lastSentAt   DateTime?
  revokedAt    DateTime?
  createdAt    DateTime  @default(now())
  updatedAt    DateTime  @updatedAt

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([userId, endpointHash])
  @@index([userId, isActive])
}

model WearableConnection {
  id             String                   @id @default(uuid()) @db.Uuid
  userId         String                   @db.Uuid
  provider       WearableProvider
  status         WearableConnectionStatus @default(CONNECTED)
  deviceLabel    String?
  scopes         String[]                 @default(["STEPS", "CARDIO", "WEIGHT"])
  accessTokenEnc String?                  // Encrypted at rest; NEVER returned in DTOs
  lastSyncedAt   DateTime?
  lastSyncStatus String?
  createdAt      DateTime                 @default(now())
  updatedAt      DateTime                 @updatedAt

  user     User              @relation(fields: [userId], references: [id], onDelete: Cascade)
  syncLogs WearableSyncLog[]

  @@unique([userId, provider])
  @@index([userId, status])
}

model WearableSyncLog {
  id              String           @id @default(uuid()) @db.Uuid
  userId          String           @db.Uuid
  connectionId    String?          @db.Uuid
  provider        WearableProvider
  importFormat    String           @default("JSON") // JSON | CSV
  recordsReceived Int              @default(0)
  importedCount   Int              @default(0)
  dedupedCount    Int              @default(0)
  overlappedCount Int              @default(0)
  failedCount     Int              @default(0)
  status          String           // SUCCESS | PARTIAL | FAILED
  summary         Json?
  errorMessage    String?
  syncedAt        DateTime         @default(now())

  user       User                @relation(fields: [userId], references: [id], onDelete: Cascade)
  connection WearableConnection? @relation(fields: [connectionId], references: [id], onDelete: SetNull)

  @@index([userId, syncedAt])
  @@index([connectionId, syncedAt])
}
```

### 4.4 Additive Seed Extensions (`backend/prisma/seed.ts`)
- Populate deterministic `barcode` values (`EAN-13` / `UPC-A`) on packaged Indian & global catalog staples (e.g., Amul Taaza Milk, Britannia Whole Wheat Bread, Quaker Rolled Oats, Epigamia Greek Yogurt, MuscleBlaze Whey, Pintola Peanut Butter) using `seedKey` idempotent upserts so `GET /api/v1/foods/barcode/:code` works out of the box in local and E2E test environments.

---

## 5. Backend NestJS Modules & API Contracts (`backend/src/`)

Register `NotificationsModule` and `WearablesModule` in `AppModule` (`backend/src/app.module.ts`), alongside updates to `FoodsModule` and `AiModule`. Every controller applies `@UseGuards(JwtAuthGuard, UserThrottlerGuard)` (note: add `UserThrottlerGuard` to `FoodsController` as well as class-level guard).

### 5.1 `FoodsModule` (`/api/v1/foods`)
- **`GET /api/v1/foods/barcode/:code`**
  - **Route Placement:** Declared **above** `@Get(':foodItemId/substitutes')` in `FoodsController`.
  - **Validation:** `code` trimmed and validated against `/^\d{8,14}$/` (`400 INVALID_BARCODE_FORMAT` on invalid characters/length).
  - **Lookup Logic (`FoodsService.lookupByBarcode`):**
    1. Generate candidate codes: `[normalizedCode]` plus `normalizedCode.length === 12 ? ['0' + normalizedCode] : normalizedCode.length === 13 && normalizedCode.startsWith('0') ? [normalizedCode.slice(1)] : []` (UPC-A <-> EAN-13 equivalence).
    2. Query `prisma.foodCatalogItem.findFirst({ where: { barcode: { in: candidates }, OR: [{ createdByUserId: null }, { createdByUserId: userId }] }, include: { preferences: { where: { userId }, take: 1 } } })`.
    3. Load `UserProfile` (`allergies`, `dietaryPreferences`) to compute advisory allergen/dietary conflict flags without hiding scanned packaged items (`profileWarnings: string[]`).
    4. If not found, throw `NotFoundException({ code: 'BARCODE_NOT_FOUND', message: 'No catalog item matches this barcode', barcode: normalizedCode, canCreateCustomFood: true })` (`404`).
  - **Custom Food Extension:** Extend `CreateCustomFoodDto` (`backend/src/foods/dto/foods.dto.ts`) with `@IsOptional() @Matches(/^\d{8,14}$/) barcode?: string;` and `@IsOptional() @MaxLength(80) brandName?: string;` so fallback creation immediately binds the scanned barcode.

### 5.2 Upgraded `AiModule` (`/api/v1/ai`)
- **`AiTaskType` Extension (`backend/src/ai/providers/llm.provider.ts`):**
  - Add `'VOICE_PARSE'` to `AiTaskType`.
  - Add deterministic `VOICE_PARSE` handler to `MockLlmProvider` (`backend/src/ai/providers/mock.provider.ts`) and JSON schema support in `GeminiProvider`.
- **Hardened `POST /api/v1/ai/nutrition/analyze-meal`:**
  - **Controller (`AiController`):**
    ```ts
    @UseInterceptors(
      FileInterceptor('image', {
        limits: { fileSize: 5 * 1024 * 1024, files: 1 },
      }),
    )
    ```
  - **Service (`AiService.analyzeMealPhoto`):**
    1. `await this.assertDailyQuota(userId)`.
    2. Validate non-empty buffer and `<= 5 * 1024 * 1024` bytes.
    3. Call shared `sanitizeAndStripProgressImage(fileBuffer)` (`backend/src/common/utils/image-sanitizer.ts`, preserving exact `progress/domain/image-sanitizer.ts` logic) to verify JPEG/PNG/WebP magic bytes and strip EXIF/APPn/COM/tEXt/iTXt/XMP metadata **before** passing `sanitized.cleanBuffer` and `sanitized.mimeType` to `this.analyzeImage`.
    4. Validate bounds on each detected food (`calories >= 0 && <= 5000`, `protein >= 0 && <= 500`, `carbs >= 0 && <= 1000`, `fat >= 0 && <= 500`, `confidence` clamped to `[0, 1]`).
    5. Perform best-effort catalog matching against visible `FoodCatalogItem` entries by normalized name/alias to attach optional `matchedCatalogItemId` and `isEstimate: true` (never auto-logging).
- **New `POST /api/v1/ai/nutrition/parse-voice-text`:**
  - **Throttle:** `@Throttle({ default: { limit: 15, ttl: 60000 } })`, `@HttpCode(HttpStatus.OK)`.
  - **Request DTO (`ParseVoiceMealDto`):**
    - `transcript`: `@IsString() @IsNotEmpty() @MinLength(2) @MaxLength(500)`
    - `mealTypeHint?`: `@IsOptional() @IsEnum(MealType)`
    - `locale?`: `@IsOptional() @IsString() @MaxLength(16)` (e.g., `en-IN`, `en-US`)
  - **Execution Pipeline (`AiService.parseVoiceMeal`):**
    1. `await this.assertDailyQuota(userId)`.
    2. Normalize and strip ASCII control chars from `transcript`.
    3. Fetch top candidate `FoodCatalogItem` rows (visible to `userId`) matching extracted keywords from `transcript` (`take: 25`, projecting `id, name, aliases, caloriesPer100g, proteinPer100g, carbsPer100g, fatPer100g, commonServings, allergens`).
    4. Build prompt with `this.buildUntrustedPrompt(...)` passing `{ untrustedTranscript, mealTypeHint, catalogCandidates }` and invoke `this.generateStructuredText(userId, 'VOICE_PARSE', { ... })`.
    5. Deterministically clamp macros (`calories`, `protein`, `carbs`, `fat`, `estimatedQuantity`), resolve `catalogItemId` only if it exists in the queried `catalogCandidates` map (preventing fabricated UUIDs), recalculate totals from validated items, and return `{ mealName, mealType, foods, totalCalories, totalProtein, totalCarbs, totalFat, confidence, isEstimate: true, disclaimer: 'Review and edit quantities before logging.' }`.

### 5.3 `NotificationsModule` (`/api/v1/notifications`)
- **`GET /api/v1/notifications/preferences`** â€” Returns the user's `NotificationPreference` (or creates/returns defaults cleanly without leaking other users' records) plus current push capability status (`vapidConfigured: boolean`).
- **`PUT /api/v1/notifications/preferences`** â€” Validates `HH:mm` 24-hour regex (`/^([01]\d|2[0-3]):[0-5]\d$/`), IANA timezone string (`<= 64` chars), and boolean flags; upserts `NotificationPreference` by `userId`.
- **`GET /api/v1/notifications/vapid-public-key`** â€” Returns `{ configured: boolean, publicKey: string | null }` (`200 OK`). Never throws `500` when VAPID env vars are unset.
- **`POST /api/v1/notifications/subscriptions`** (`x-idempotency-key?`, `@Throttle({ default: { limit: 10, ttl: 60000 } })`)
  - **Body (`RegisterPushSubscriptionDto`):**
    - `endpoint`: `@IsUrl({ protocols: ['https'], require_protocol: true }) @MaxLength(2048)` (plus domain/SSRF validator rejecting `localhost`, `127.0.0.1`, `::1`, `169.254.*`, `10.*`, `192.168.*` in production).
    - `keys`: `{ p256dh: string (base64url, <= 256), auth: string (base64url, <= 128) }`
    - `deviceLabel?`: `@IsOptional() @MaxLength(80)`
  - **Behavior:** Computes `endpointHash = sha256(endpoint)`, upserts `PushSubscription` on `@@unique([userId, endpointHash])` setting `isActive: true, revokedAt: null`, and returns sanitized DTO (`id, endpointPreview, endpointHash, deviceLabel, isActive, createdAt` â€” omitting `p256dh`/`auth`).
- **`DELETE /api/v1/notifications/subscriptions/:id`** (`ParseUUIDPipe`) â€” Owner-scoped delete (`where: { id, userId }`, `404` if not found/not owned).
- **`POST /api/v1/notifications/test-dispatch`** (`@Throttle({ default: { limit: 5, ttl: 60000 } })`) â€” Sends a synthetic reminder notification (or optional custom safe preset `type: 'MEAL_REMINDER' | 'HYDRATION' | 'WORKOUT' | 'TEST'`) across active `PushSubscription` rows using `PUSH_TRANSPORT`:
  - Returns `{ dispatchedCount, deactivatedCount, fallbackUsed, mode: 'WEB_PUSH' | 'IN_APP_FALLBACK', message }`.
  - Automatically marks any subscription returning `404`/`410` from upstream push service as `isActive: false, revokedAt: now()`.

### 5.4 `WearablesModule` (`/api/v1/wearables`)
- **`GET /api/v1/wearables/connections`** â€” Lists all configured `WearableConnection` rows for `userId` alongside the 5 supported providers (`APPLE_HEALTH`, `HEALTH_CONNECT`, `GARMIN`, `FITBIT`, `STRAVA`) and last 10 `WearableSyncLog` entries. Explicitly selects safe fields (**never** `accessTokenEnc`).
- **`POST /api/v1/wearables/connections`** â€” Upserts `WearableConnection` on `@@unique([userId, provider])`:
  - **Body (`ConfigureWearableConnectionDto`):** `provider: WearableProvider`, `status?: WearableConnectionStatus`, `deviceLabel?: string (<= 80)`, `scopes?: ('STEPS' | 'CARDIO' | 'WEIGHT')[]`, `syncToken?` (if provided, encrypted via AES-256-GCM using `WEARABLE_TOKEN_SECRET` / derived server key into `accessTokenEnc` and never echoed).
- **`DELETE /api/v1/wearables/connections/:provider`** â€” Validates `provider` against `WearableProvider` enum (`ParseEnumPipe(WearableProvider)`), disconnects/deletes user's `WearableConnection` (`404` if not connected), preserving historical `WearableSyncLog` and imported `Activity`/`Weight` logs.
- **`POST /api/v1/wearables/import`** (`x-idempotency-key?`, `@Throttle({ default: { limit: 10, ttl: 60000 } })`)
  - **Body (`ImportWearableDataDto`):**
    - `provider`: `@IsEnum(WearableProvider)`
    - `format`: `@IsOptional() @IsIn(['JSON', 'CSV'])` (default `'JSON'`)
    - `csvPayload?`: `@IsOptional() @IsString() @MaxLength(524288)` (when `format === 'CSV'`, parsed deterministically with strict header allowlist: `type,date,steps,activeMinutes,distanceKm,activityType,intensity,startedAt,endedAt,avgHeartRateBpm,caloriesBurned,weightKg,externalId`)
    - `dailyActivity?`: `@IsOptional() @IsArray() @ArrayMaxSize(90)` (`date`, `steps`, `activeMinutes?`, `distanceKm?`, `estimatedActiveKcal?`, `includesCardioBurn?`, `externalHash?`)
    - `cardioSessions?`: `@IsOptional() @IsArray() @ArrayMaxSize(200)` (`activityType`, `intensity?`, `startedAt`, `endedAt`, `distanceKm?`, `avgHeartRateBpm?`, `caloriesBurnedOverride?`, `externalHash?`, `allowOverlapOverride?`)
    - `weightEntries?`: `@IsOptional() @IsArray() @ArrayMaxSize(90)` (`date`, `weight`, `weightUnit?: 'KG' | 'LB'`, `note?`)
    - Global batch cap: total records across all arrays `<= 500` (`400` if exceeded or empty).
  - **Execution & Deduplication (`WearablesService.importData`):**
    1. Verify or auto-create `WearableConnection` (`status: CONNECTED`) if valid; reject with `409 WEARABLE_CONNECTION_PAUSED` if user explicitly set `status === 'PAUSED'`.
    2. Map `WearableProvider` -> `ActivitySource` (1:1 enum match).
    3. Delegate **each record** in sequence:
       - `dailyActivity` -> `ActivityService.upsertDailyActivity(userId, { ...item, source })`; catch `ConflictException` (`DUPLICATE_ACTIVITY_HASH`) -> `dedupedCount++`.
       - `cardioSessions` -> `ActivityService.logCardioSession(userId, { ...item, source })`; catch `ConflictException` (`DUPLICATE_ACTIVITY_HASH` -> `dedupedCount++`; `CARDIO_WINDOW_OVERLAP` -> `overlappedCount++`).
       - `weightEntries` -> `ProgressService.logWeight(userId, { ...item, source })`.
       - Any validation error on a single record is captured in `errors[]` (`failedCount++`) without crashing valid sibling records.
    4. Persist `WearableSyncLog` (`SUCCESS` if `failedCount === 0`, `PARTIAL` if some succeeded and some failed, `FAILED` if all failed) and update `WearableConnection.lastSyncedAt` & `lastSyncStatus`.
    5. Return `{ syncLogId, provider, status, counts: { received, imported, deduped, overlapped, failed }, errors: errors.slice(0, 20), syncedAt }`.

---

## 6. Next.js BFF & Web PWA Architecture (`web-app/`)

### 6.1 BFF Proxy & Cache Hardening
- **`web-app/src/lib/server/bff.ts`:** Add `'notifications'` and `'wearables'` to `ALLOWED_PROXY_PREFIXES`.
- **`web-app/src/app/api/v1/[...path]/route.ts`:** Add `'notifications'` and `'wearables'` to `SENSITIVE_CACHE_PREFIXES` so all responses enforce `Cache-Control: no-store, private` and `Pragma: no-cache`. Existing `MAX_BFF_BODY_BYTES` (`6 MB`) and `arrayBuffer()` forwarding handle `analyze-meal` multipart uploads safely.
- **Permission-Policy Note:** `backend/src/main.ts` restricts `camera=(), microphone=()` on the API origin (`:3000`). The Next.js PWA origin (`:3001`) must **not** block `camera` or `microphone` on same-origin pages so `/nutrition` (`BarcodeDetector` / photo capture) and `/coach` (Web Speech API) function properly; if a `Permissions-Policy` header is added in `web-app/next.config.ts`, set `camera=(self), microphone=(self), geolocation=()`.

### 6.2 Service Worker Push & Click Safety (`web-app/public/sw.js`)
Extend `web-app/public/sw.js` (incrementing `CACHE_NAME` to `'nutriai-os-shell-v2'` if shell assets change, keeping `/api/` strictly excluded from caching):
- **`push` listener:**
  - Parse `event.data?.json()` inside `try/catch` with text fallback; sanitize `title` (`<= 80` chars) and `body` (`<= 240` chars).
  - Validate `data.url` via a strict relative-path helper (`sanitizeNotificationTargetUrl(rawUrl)`): accept **only** strings starting with a single `/` (not `//`, not `\`, no `javascript:` / `http:` / `https:` external origins) matching an allowlisted app route (`/`, `/nutrition`, `/workout`, `/progress`, `/coach`, `/settings`), defaulting to `'/'`.
  - Render via `self.registration.showNotification(title, { body, tag, data: { url: safeUrl }, icon: '/icons/icon-192.png' })`.
- **`notificationclick` listener:**
  - `event.notification.close()`.
  - Re-validate `event.notification.data?.url` with `sanitizeNotificationTargetUrl`.
  - Focus existing same-origin `WindowClient` and call `client.navigate(safeUrl)` if supported, or `self.clients.openWindow(new URL(safeUrl, self.location.origin).href)`.

### 6.3 PWA Page & Component Additions (`web-app/src/`)
1. **`web-app/src/app/nutrition/page.tsx` + `components/nutrition/`:**
   - Add three capture drawers/tabs alongside existing food search:
     - **Photo Scan (`MealPhotoScanDrawer.tsx`):** Drag/drop or `<input type="file" accept="image/jpeg,image/png,image/webp" capture="environment">` (`<= 5 MB` client pre-check), calls `POST /api/v1/ai/nutrition/analyze-meal`, displays **editable staged items** with confidence badge and `"Confirm & Log Meal"` CTA (`POST /api/v1/nutrition/meals`).
     - **Voice Log (`VoiceMealDrawer.tsx`):** Uses Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`) with visual listening indicator + editable transcript textarea fallback (accessible when microphone/Speech API is unsupported), calls `POST /api/v1/ai/nutrition/parse-voice-text`, stages editable items before `POST /api/v1/nutrition/meals`.
     - **Barcode Scan (`BarcodeScannerDrawer.tsx`):** Feature-detects `'BarcodeDetector' in window` + camera stream for live EAN-13/EAN-8/UPC-A scanning **plus** an always-visible accessible numeric barcode input + lookup button calling `GET /api/v1/foods/barcode/:code`. On `404`, presents inline custom-food creation pre-filled with the scanned `barcode`.
2. **`web-app/src/app/coach/page.tsx` + `components/coach/CoachWorkspace.tsx`:**
   - Add a **Voice Dictation (`Mic`)** button inside the coach message composer using browser Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`) that populates/appends to the draft input cleanly (never auto-sending without user review) and hides/disables gracefully with tooltip when unsupported.
3. **`web-app/src/app/settings/page.tsx` + `components/settings/`:**
   - **`NotificationPreferencesPanel.tsx`:** Meal/hydration/workout/weekly-report toggles, quiet hours & timezone controls (`GET`/`PUT /api/v1/notifications/preferences`), browser Web Push opt-in button (queries `GET /api/v1/notifications/vapid-public-key`, calls `registration.pushManager.subscribe` only when `configured === true` and permission is granted, registers via `POST /api/v1/notifications/subscriptions`), and `"Send Test Notification"` trigger (`POST /api/v1/notifications/test-dispatch`).
   - **`WearableSyncPanel.tsx`:** Displays the 5 connectors (`Apple Health`, `Health Connect`, `Garmin`, `Fitbit`, `Strava`), connect/pause/disconnect actions (`POST`/`DELETE /api/v1/wearables/connections`), honest PWA export-bridge description, and recent `WearableSyncLog` history.
4. **`web-app/src/app/progress/page.tsx` + `components/progress/WearableImportModal.tsx`:**
   - Add **"Import Wearable Data"** button in `/progress` (Activity & Body overview header) opening a modal/drawer to select provider, upload a JSON or CSV export file (`<= 512 KB` / `500` records) or paste sample bundle, submit `POST /api/v1/wearables/import` with `x-idempotency-key`, and immediately invalidate `['activity']` and `['progress']` React Query caches while displaying imported/deduped/overlapped counts.

---

## 7. Capacity, Performance & Resilience Budgets

| Subsystem / Path | Expected RPS (Peak 3x) | Payload & Latency Budget | Resilience & Fallback Strategy |
|---|---|---|---|
| `GET /api/v1/foods/barcode/:code` | `15 RPS` (`45 RPS` peak) | `< 1 KB` JSON; `P95 < 40 ms` | Indexed `FoodCatalogItem.barcode`; deterministic `404` -> custom food fallback |
| `POST /api/v1/ai/nutrition/analyze-meal` | `2 RPS` (`6 RPS` peak) | `<= 5 MB` upload (`30 MB` RAM spike at 6 concurrent); `P95 < 4500 ms` | Multer `5 MB` cap + `@Throttle(5/60s)` + `assertDailyQuota` + EXIF strip + `MockLlmProvider` fallback |
| `POST /api/v1/ai/nutrition/parse-voice-text` | `5 RPS` (`15 RPS` peak) | `<= 500` char transcript; `P95 < 1800 ms` | `@Throttle(15/60s)` + `assertDailyQuota` + `FoodCatalogItem` grounding + `MockLlmProvider` |
| `POST /api/v1/notifications/test-dispatch` | `3 RPS` (`9 RPS` peak) | `<= 4 KB` RFC 8291 ciphertext; `5000 ms` timeout | Graceful `IN_APP_FALLBACK` when VAPID unset; zero retries on `404`/`410` (auto-deactivate subscription) |
| `POST /api/v1/wearables/import` | `2 RPS` (`6 RPS` peak) | `<= 500` records / `512 KB`; `P95 < 1200 ms` | `x-idempotency-key` replay protection + per-record `ActivityService` dedup/overlap isolation + `WearableSyncLog` |

---

## 8. Blueprint Verification & Handoff Checklist

- [x] **Monolith-First Verified:** All Phase 6 capabilities fit cleanly inside NestJS Modular Monolith + Next.js BFF without distributed service overhead.
- [x] **Additive Schema & API Compatibility:** Zero breaking edits to Phases 0â€“5 models or endpoints; `FoodCatalogItem.barcode` `@unique` preserved with `@@index([barcode])`.
- [x] **All 4 ADRs Authored (`ADR-020`..`ADR-023`):** Multimodal staging + EXIF strip, Pure-Node graceful VAPID degradation, Honest Wearable Bridge delegating to `ActivityService`/`ProgressService`, Dual `BarcodeDetector` + numeric fallback.
- [x] **Handoff Targets:** Ready for **Security Specialist (`docs/SECURITY_PHASE6.md`)**, **Backend & Database Engineers (`backend/`)**, and **Frontend Engineer (`web-app/`)** under Phase 6 Gate A/B governance.