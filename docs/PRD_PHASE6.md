# PRD — Phase 6: Multimodal Food Photo Recognition, Voice Logging, Barcode Lookup, Web Push Notifications & Wearable Sync Connectors

- **PRD ID:** `PRD-NUTRIAI-P6`
- **Version:** `1.0.0`
- **Status:** `APPROVED_GATE_A`
- **Parent Spec:** [PROJECT.md](../PROJECT.md) | **Modules Covered:** `M3` Advanced (Photo Scan, Voice-to-Log & Barcode Lookup), `M7` Advanced (Wearable Connectors & Normalized Import Sync), `M9` Voice Input (`/coach` Dictation), `M11` Reminders (Web Push & Quiet Hours), `M14` Settings (Notifications & Wearable Management)
- **Prior Baselines:** [PRD_PHASE1.md](PRD_PHASE1.md), [PRD_PHASE2.md](PRD_PHASE2.md), [PRD_PHASE3.md](PRD_PHASE3.md), [PRD_PHASE4.md](PRD_PHASE4.md), [PRD_PHASE5.md](PRD_PHASE5.md) (Phases 1–5 Complete & Verified)
- **Target Codebases:** `backend/` (`NestJS 11`, `Prisma 6.19.3`, `PostgreSQL`) and `web-app/` (`Next.js 16`, `React 19`, `TanStack Query v5`, `Zustand v5`, `Zod v4`, `public/sw.js`)

---

## 1. Phase 6 Goals, Governing Outcomes, Personas & Scope

### 1.1 Goals & Outcome Traceability
Phase 6 lowers daily friction across nutrition logging, AI coaching, habit adherence, and cross-device activity tracking while preserving NutriAI OS's core epistemic honesty, human authority, and privacy guarantees:
- **`OUT-01` (Build muscle):** Faster macro and protein capture via meal photo analysis, natural-language voice parsing, and packaged-food barcode scanning, combined with imported strength/activity and weigh-in telemetry.
- **`OUT-02` (Lose body fat):** Accurate portion-editable nutrition intake (never blindly trusting unreviewed AI vision estimates) and deduplicated wearable activity/weigh-in imports that prevent double-counted calorie burn.
- **`OUT-03` (Improve body composition):** Unified tracking of nutrition, wearable cardio/steps, and wearable scale weigh-ins in canonical metric units (`kg`, `g`, `km`, `ml`).
- **`OUT-04` (Improve strength and fitness):** Voice-enabled `/coach` thread input, workout/cardio wearable import with temporal overlap protection, and timely workout reminders.
- **`OUT-05` (Maintain long-term consistency):** Multi-modal quick-log workflows (`Photo Scan`, `Voice Log`, `Barcode`), privacy-preserving Web Push hydration/meal/workout reminders with quiet-hours suppression, and zero-shame UX across browsers with graceful fallbacks.

### 1.2 Target Personas & Freemium Differentiation (`DEC-02`)
| Persona ID | Role | Primary Phase 6 Goal |
|---|---|---|
| `PER-01` | General User (`USER`, `FREE`) | Use Barcode Lookup (`GET /api/v1/foods/barcode/:code`), Custom Barcode Food creation, Manual/JSON/CSV Wearable Import, Web Push Notification Preferences, and bounded daily AI quotas (`AiUsageLog`: `30` req/day) for Photo Scan & Voice Food Parse. |
| `PER-02` | Pro Subscriber (`USER`, `PRO`) | High-capacity daily AI quotas (`250` req/day) across Meal Photo Recognition, Voice-to-Log Food Parsing, and Voice-to-`/coach` dictation alongside full Wearable & Web Push workflows. |
| `PER-03` | Platform Admin (`ADMIN`) | Same user-facing capabilities plus downstream `AiUsageLog` telemetry for `MEAL_VISION` and `VOICE_FOOD_PARSE` (Admin Console UI remains deferred to Phase 7). |

### 1.3 Scope Boundaries

#### In-Scope (Phase 6)
1. **Multimodal Meal Photo Recognition UI (`/nutrition` -> "Photo Scan"):** Connects existing `POST /api/v1/ai/nutrition/analyze-meal` (hardened with Multer `<= 5 MB` caps, JPEG/PNG/WebP MIME & magic-byte validation, and EXIF/GPS metadata stripping) to a mobile camera/file upload preview and a mandatory **Human-in-the-loop Review & Edit** modal before staging/logging via `POST /api/v1/nutrition/meals`.
2. **Voice-to-Log Food & AI Coach Input (`POST /api/v1/ai/nutrition/parse-voice-text`):** Parses natural-language food utterances (e.g., `"2 rotis and 1 bowl dal tadka for lunch"`) using `Web Speech API` (`SpeechRecognition` / `webkitSpeechRecognition`) when supported AND an always-available accessible transcript text input fallback on all browsers/headless Chrome; deterministically matches `FoodCatalogItem` + `LlmProvider` into editable candidates (`Human Authority`) ready for `/nutrition` Meal Composer (`MealBuilderForm`), plus a microphone/dictation button on `/coach` threads.
3. **Barcode Lookup UI (`GET /api/v1/foods/barcode/:code` & `/nutrition` -> "Barcode"):** Adds `GET /api/v1/foods/barcode/:code` (`EAN-8`/`EAN-13`/`UPC-A`/`GTIN-14`, `8..14` digits) scoped to global or user-owned `FoodCatalogItem`, seeds barcode examples on staple catalog items, supports optional `barcode` on `CreateCustomFoodDto`, and provides progressive `BarcodeDetector` camera scanning + instant numeric manual/USB-scanner lookup + clean `404` -> `"Create Custom Food with Barcode"` shortcut.
4. **Web Push Reminders & Notification Preferences (`/settings`, `web-app/public/sw.js`, `/api/v1/notifications/*`):** Persists `NotificationPreference` and `PushSubscription`, exposes honest VAPID configuration (`isPushConfigured` flag when VAPID keys are unset in local dev), handles `push` and `notificationclick` events in `web-app/public/sw.js`, enforces user-timezone quiet-hours suppression, and supports a privacy-preserving `"Send Test Notification"` flow.
5. **Wearable Connectors & Normalized Sync Import (`/progress` & `/settings`, `/api/v1/wearables/*`):** Honest PWA disclosure regarding native HealthKit / Health Connect IPC boundaries, `WearableConnection` management (`APPLE_HEALTH`, `HEALTH_CONNECT`, `GARMIN`, `FITBIT`, `STRAVA`) with zero plaintext OAuth token leakage, and normalized JSON/CSV activity + cardio + workout + weigh-in import (`POST /api/v1/wearables/import`) routing directly through Phase 4 `ActivityService` (`externalHash` & `>= 50%` temporal overlap deduplication) and `ProgressService`.

#### Explicit Out-of-Scope (Deferred to Phase 7 / Native Wrappers)
- **Native Mobile HealthKit / Health Connect IPC SDKs:** Impossible inside a standard browser PWA without a Capacitor/React Native/Flutter native shell (honestly disclosed in UI).
- **Live Third-Party OAuth Redirect Secrets for Commercial Partner Apps:** Browser/dev flows manage `WearableConnection` metadata & normalized JSON/CSV export import without requiring live commercial Fitbit/Garmin/Strava partner client secrets in local dev; encrypted token columns remain server-side only and never leak to clients.
- **Background Cron Reminder Scheduler Workers:** Phase 6 implements preference persistence, push subscriptions, quiet-hours evaluation, Service Worker `push`/`notificationclick` handlers, and on-demand `"Send Test Notification"`; multi-tenant scheduled push dispatch queues are deferred unless explicitly added in Phase 7 hardening.
- **Admin Console (`M15`) & Full Cross-Device Playwright Release Suite:** Deferred to Phase 7.

---

## 2. Ubiquitous Language, Epistemic Rules & Safety Guardrails

1. **Human Authority Over Multimodal Estimates (No Auto-Saving):**
   - `POST /api/v1/ai/nutrition/analyze-meal` and `POST /api/v1/ai/nutrition/parse-voice-text` MUST NEVER persist `Meal` or `Food` rows automatically. Every AI-detected or voice-parsed item MUST be presented with `isEstimate`, `confidence` (`0.0..1.0`), and `assumptions` tags inside an editable review UI before the user explicitly confirms `POST /api/v1/nutrition/meals`.
2. **Epistemic Honesty on Platform Capabilities (`isPushConfigured` & Native Wearable Disclosure):**
   - When `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` / `VAPID_SUBJECT` are unset in local development, `GET /api/v1/notifications/config` MUST return `isPushConfigured: false` (`vapidPublicKey: null`) rather than generating ephemeral dummy keys or pretending push delivery succeeded.
   - Wearable UI on `/settings` and `/progress` MUST explicitly disclose that web browser PWAs cannot directly read Apple HealthKit or Android Health Connect native OS IPC stores, directing users to normalized JSON/CSV export import (`POST /api/v1/wearables/import`).
3. **Privacy-Preserving Push Payloads:**
   - Web Push notification titles and bodies MUST NOT include sensitive biometric, medical, or nutritional PII (no exact body weight, body-fat %, calorie deficit numbers, injury/pain details, or user email) because lock-screen notifications are visible without unlocking the device.
4. **Zero-Allergen & Dietary Awareness on Voice/Photo Candidates:**
   - Matched `FoodCatalogItem` records from `parse-voice-text` or `barcode` lookup MUST check `UserProfile.allergies` and `UserProfile.dietaryPreferences` and attach non-blocking `allergenWarnings` / `dietaryWarnings` so users are warned before adding conflicting items to a meal.
5. **No Double-Counting Activity & Canonical Metric Storage:**
   - Wearable imports MUST route through Phase 4 `ActivityService` (`externalHash` uniqueness and `>= 50%` temporal overlap rejection/deduplication) and `ProgressService` (`kg` canonical body weight).
6. **Untrusted Input & Media Hygiene:**
   - Meal photos are never persisted to webroot or disk, are validated by MIME + magic bytes (`<= 5 MB`), and have EXIF/GPS/metadata stripped in memory before vision inference.
   - Voice transcripts and wearable CSV/JSON strings are treated strictly as untrusted data (`buildUntrustedPrompt` JSON fencing for LLM calls; CSV formula-prefix sanitization for imported text notes).

---

## 3. Functional Requirements (`FR-P6-001` – `FR-P6-010`)

### 3.1 Multimodal Meal Photo Recognition (`FR-P6-001` – `FR-P6-002`)

- **`FR-P6-001` — Hardened Meal Photo Vision Endpoint (`POST /api/v1/ai/nutrition/analyze-meal`):**
  - Preserves existing route `POST /api/v1/ai/nutrition/analyze-meal` (`multipart/form-data`, field `image`) behind `JwtAuthGuard` and `UserThrottlerGuard` (`5 req/min`), plus `AiUsageLog` daily quota enforcement (`429 AI_DAILY_QUOTA_EXCEEDED`).
  - Enforces Multer upload limits (`fileSize: 5 * 1024 * 1024` bytes = `5 MB`, returning `413 Payload Too Large` / `400 Bad Request` on oversized files) and strict image signature verification (`verifyImageMagicBytes` for JPEG `FF D8 FF`, PNG `89 50 4E 47`, WebP `RIFF....WEBP`; returning `400` for spoofed MIME or non-image bytes).
  - Strips EXIF/GPS/XMP/COM metadata in memory prior to sending image bytes to `LlmProvider.analyzeImage` and does NOT write meal photo bytes to disk.
  - Returns `MealAnalysisResponseDto` with `mealName`, `mealType`, `foods[]` (`name`, `estimatedQuantity`, `unit`, `calories`, `protein`, `carbs`, `fat`, `confidence`), `totalCalories`, `totalProtein`, `totalCarbs`, `totalFat`, overall `confidence` (`0..1`), `isEstimate: true`, and `assumptions: string[]` (plus `notes`).
  - **Failure Paths:** Empty/missing file (`400`), unsupported MIME/magic bytes (`400`), `> 5 MB` (`413`/`400`), no foods detected (`400`), rate/daily quota exceeded (`429`).

- **`FR-P6-002` — `/nutrition` "Photo Scan" Mobile Upload & Human-in-the-Loop Review Modal:**
  - Adds a `"Photo Scan"` entry point on `/nutrition` (Today tab / Meal Composer header, `>= 44x44px` touch target) opening a mobile-friendly upload/camera flow (`<input type="file" accept="image/jpeg,image/png,image/webp" capture="environment">` with local preview + client-side `<= 5 MB` and file-type pre-check).
  - Displays explicit loading state during analysis and inline `<ErrorBanner>` on network/quota/validation errors without losing selected date or existing staged meal items.
  - Opens a mandatory **Human-in-the-Loop Review & Edit Modal** displaying:
    - Epistemic estimate badge (`"AI Estimate · Not Saved Yet"`), overall `confidence` percentage badge, and `assumptions` tags.
    - Target meal slot selector (`BREAKFAST`, `LUNCH`, `EVENING_SNACK`, `DINNER`, `PRE_WORKOUT`, `POST_WORKOUT`).
    - Per-food editable fields: `name`, `servingSize`, `servingUnit`, `calories` (`>= 0`, `<= 10000`), `protein`, `carbs`, `fat` (`>= 0`, `<= 1000`), and item remove/add controls, with live `tabular-nums` recalculated totals.
  - User confirms via either **"Add to Meal Composer"** (stages into `MealBuilderForm`) or **"Log Meal Now"** (calls `POST /api/v1/nutrition/meals` with `x-idempotency-key`). Modal supports `Escape` close and never auto-saves on scan completion.

### 3.2 Voice-to-Log Food & AI Coach Input (`FR-P6-003` – `FR-P6-004`)

- **`FR-P6-003` — Voice/Natural-Language Food Parsing Endpoint (`POST /api/v1/ai/nutrition/parse-voice-text`):**
  - Accepts `{ transcript: string (1..500 trimmed chars), mealTypeHint?: MealType, date?: YYYY-MM-DD }` behind `JwtAuthGuard`, `UserThrottlerGuard` (`10 req/min`), and `AiUsageLog` daily quota enforcement (`429`).
  - Wraps `transcript` strictly via `AiService.buildUntrustedPrompt(...)` when invoking `LlmProvider.generateStructuredText(..., 'VOICE_FOOD_PARSE', ...)` (`MockLlmProvider` & `GeminiProvider` parity).
  - Performs deterministic `FoodCatalogItem` matching (scoped to `createdByUserId IS NULL OR createdByUserId = userId`, matching `name`, `aliases`, and household serving units such as `roti`, `katori`, `bowl`, `piece`, `cup`, `tbsp`, `g`, `ml` from `commonServings`) and resolves unmatched items via `LlmProvider` macro estimates.
  - Checks user `UserProfile.allergies` and `UserProfile.dietaryPreferences` against matched catalog items to populate `allergenWarnings: string[]` and `dietaryWarnings: string[]`.
  - Returns `{ transcript, suggestedMealType, isEstimate: true, confidence, assumptions: string[], items: VoiceParsedFoodCandidate[] }` where each candidate includes `name`, `quantity`, `servingSize`, `servingUnit`, `totalGrams`, `calories`, `protein`, `carbs`, `fat`, `fiber`, `catalogItemId: string | null`, `matchSource: 'CATALOG' | 'AI_ESTIMATE'`, `confidence`, `allergenWarnings`, and `dietaryWarnings`. Never writes to `Meal` or `Food` tables.
  - **Failure Paths:** Empty/whitespace or `> 500` char transcript (`400`), unrecognized/zero food items (`400` with helpful retry message), quota/rate limit (`429`).

- **`FR-P6-004` — Progressive Web Speech API & Accessible Transcript Fallback (`/nutrition` & `/coach`):**
  - On `/nutrition`, adds a `"Voice Log"` panel/modal featuring:
    - Progressive `SpeechRecognition` / `webkitSpeechRecognition` microphone button (`>= 44x44px`, visual listening indicator, explicit handling for `not-allowed`, `no-speech`, `network`, or unsupported browser states).
    - **Always-visible accessible `<textarea>` / `<input>` transcript field** + `"Parse Meal"` button so users on browsers without `Web Speech API` (Firefox, privacy-hardened Safari, headless Chromium CI) can type or paste `"2 rotis and 1 bowl dal tadka for lunch"` reliably.
    - Editable candidate review list (`Human Authority`) showing `CATALOG` vs `AI Estimate` badges, confidence, assumption tags, and any allergen warnings, allowing users to adjust quantities/macros or uncheck items before clicking **"Add Selected to Meal Composer"** (`MealBuilderForm`).
  - On `/coach` (`CoachWorkspace`), adds an accessible microphone dictation button next to the message composer (`SpeechRecognition` when supported, appending recognized speech into the editable draft input — never auto-sending without user confirmation; when unsupported, displays clear tooltip/helper text without breaking text entry).

### 3.3 Barcode Lookup & Custom Barcode Creation (`FR-P6-005` – `FR-P6-006`)

- **`FR-P6-005` — Barcode Lookup Endpoint & Custom Barcode Persistence (`GET /api/v1/foods/barcode/:code`, `POST /api/v1/foods/custom`):**
  - Adds `GET /api/v1/foods/barcode/:code` in `FoodsController` behind `JwtAuthGuard`.
  - Validates `:code` strictly against `/^\d{8,14}$/` (`EAN-8`, `UPC-A` 12-digit, `EAN-13`, `GTIN-14`); non-matching formats (letters, spaces, `< 8` or `> 14` digits) return `400 Bad Request`.
  - Queries `FoodCatalogItem` where `barcode = code` AND `(createdByUserId IS NULL OR createdByUserId = userId)`. If absent or owned by another user, returns `404 Not Found` (`code: 'BARCODE_NOT_FOUND'`) to prevent cross-user BOLA/enumeration.
  - Attaches user profile conflict flags (`allergenConflicts`, `dietaryConflicts`) alongside `commonServings` and per-100g macros.
  - Updates `FoodsSeedService` / `food-catalog.seed.ts` with deterministic, valid seeded barcode examples on staple catalog items (e.g., packaged oats, Greek yogurt, whey protein, milk, peanut butter — respecting `@unique` constraint on `FoodCatalogItem.barcode`).
  - Extends `CreateCustomFoodDto` (`POST /api/v1/foods/custom`) with optional `barcode?: string` (`/^\d{8,14}$/`), returning `409 Conflict` if the barcode already exists on an accessible or global item.

- **`FR-P6-006` — `/nutrition` "Barcode" Scanner & Instant Manual/USB Lookup UI:**
  - Adds a `"Barcode"` lookup drawer/modal on `/nutrition` (`>= 44x44px` trigger button) supporting two equal-class paths:
    1. **Camera Scanner (Progressive Enhancement):** When `navigator.mediaDevices?.getUserMedia` and `window.BarcodeDetector` are available, offers `"Start Camera Scan"` (`ean_13`, `ean_8`, `upc_a`, `upc_e`) with stop/cleanup on close (`stream.getTracks().forEach(t => t.stop())`) and clean permission-denied recovery.
    2. **Instant Manual / USB Scanner Input (Always Available):** Numeric `inputMode="numeric"` field (`8..14` digits, `Enter` to lookup) that works on desktop keyboards, mobile browsers, headless Chromium, and HID USB/Bluetooth barcode scanners.
  - On `200 OK`: renders the matched `FoodCatalogItem`, serving selector/multiplier (`100g` or `commonServings`), allergen/dietary badge if applicable, and **"Add to Meal Composer"** (`MealBuilderForm`).
  - On `404 Not Found`: renders an honest empty state displaying the scanned code and a **"Create Custom Food with Barcode"** CTA that opens the Custom Food creation form pre-populated with `barcode`, saving via `POST /api/v1/foods/custom` and immediately staging the new food if desired.

### 3.4 Web Push Reminders & Notification Preferences (`FR-P6-007` – `FR-P6-008`)

- **`FR-P6-007` — Notification Config, Preferences, Push Subscriptions & Test Dispatch (`/api/v1/notifications/*`):**
  - New `NotificationsModule` (`@UseGuards(JwtAuthGuard)`) exposing:
    - `GET /api/v1/notifications/config`: Returns `{ isPushConfigured: boolean, vapidPublicKey: string | null }`. Sets `isPushConfigured: true` only when `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, and `VAPID_SUBJECT` are validly configured; otherwise `isPushConfigured: false` and `vapidPublicKey: null`.
    - `GET /api/v1/notifications/preferences` & `PUT /api/v1/notifications/preferences`: Reads/upserts `NotificationPreference` (`hydrationEnabled: boolean`, `mealRemindersEnabled: boolean`, `workoutRemindersEnabled: boolean`, `quietHoursStart: "HH:mm"` default `"22:00"`, `quietHoursEnd: "HH:mm"` default `"07:00"`, `timezone: string` valid IANA timezone e.g. `"UTC"` / `"Asia/Kolkata"` / `"America/New_York"`). Validates `HH:mm` (`00:00`–`23:59`) and valid IANA timezone (`Intl.DateTimeFormat`).
    - `GET /api/v1/notifications/subscriptions`, `POST /api/v1/notifications/subscriptions`, `DELETE /api/v1/notifications/subscriptions/:id`: Persists `PushSubscription` (`endpoint`, `p256dh`, `auth`, `userAgent` truncated `<= 255` chars), validates `endpoint` URL (`https:` or `http://localhost`/`http://127.0.0.1` for local dev only — rejecting private RFC1918/metadata SSRF targets), upserts by `(userId, endpoint)`, and enforces owner-scoped `DELETE` (`ParseUUIDPipe`, `404` cross-user).
    - `POST /api/v1/notifications/test`: Evaluates current wall-clock time in the user's configured `timezone` against `[quietHoursStart, quietHoursEnd]` (supporting overnight wraparound such as `22:00` -> `07:00`).
      - If within quiet hours (unless `ignoreQuietHours` is not allowed — test respects quiet hours by default and reports `{ sent: false, suppressedByQuietHours: true, reason, localTime, quietHoursWindow }` with `200 OK` so users can verify quiet-hours suppression!).
      - If `isPushConfigured === false`: returns `{ sent: false, isPushConfigured: false, suppressedByQuietHours: false, message: 'Web Push VAPID keys are not configured on this server.' }` cleanly (`200` or `503` — deterministic, non-crashing).
      - If configured & user has active subscriptions & outside quiet hours: dispatches a privacy-preserving generic payload (`title: "NutriAI OS Reminder"`, `body: "Time for a quick check-in — tap to open your daily tracker."`, `url: "/nutrition"`) via `web-push` (`410 Gone` / `404` expired endpoints auto-pruned from DB).

- **`FR-P6-008` — `/settings` Notifications UI & `web-app/public/sw.js` Web Push Handlers:**
  - Adds a **"Notifications"** card/tab section in `web-app/src/app/settings/page.tsx`:
    - Displays browser permission status (`Notification.permission`: `default` | `granted` | `denied` | `unsupported`) and server push status badge (`Configured` vs `VAPID Not Configured (Local Dev)`).
    - Controls for `hydrationEnabled`, `mealRemindersEnabled`, `workoutRemindersEnabled`, `quietHoursStart` (`type="time"`), `quietHoursEnd` (`type="time"`), and `timezone` (pre-populated from `Intl.DateTimeFormat().resolvedOptions().timeZone` with searchable/select IANA options).
    - `"Enable Push on This Device"` / `"Unsubscribe This Device"` actions using `navigator.serviceWorker.ready` + `registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey })` when `isPushConfigured === true`.
    - `"Send Test Notification"` button displaying explicit outcome (`Dispatched`, `Suppressed by Quiet Hours (HH:mm–HH:mm TZ)`, or `Server VAPID Unconfigured` / `No Device Subscribed`).
  - Updates `web-app/public/sw.js`:
    - Adds `push` event listener parsing JSON safely with fallback generic copy, enforcing privacy-preserving text (no sensitive metrics), and calling `self.registration.showNotification(...)`.
    - Adds `notificationclick` event listener closing the notification, validating `data.url` strictly against a same-origin relative path allowlist (`/^\/(nutrition|workout|progress|coach|settings)?$/`, defaulting to `'/'`), focusing an existing matching client window or calling `clients.openWindow(targetUrl)`.

### 3.5 Wearable Connectors & Normalized Sync Import (`FR-P6-009` – `FR-P6-010`)

- **`FR-P6-009` — Wearable Connection Management & Honest PWA Disclosure (`/api/v1/wearables/connections`):**
  - New `WearablesModule` (`@UseGuards(JwtAuthGuard)`) managing `WearableConnection` (`id`, `userId`, `provider`: `APPLE_HEALTH | HEALTH_CONNECT | GARMIN | FITBIT | STRAVA`, `status`: `CONNECTED | DISCONNECTED | EXPORT_ONLY | ERROR`, `externalAccountLabel`, `scopes: string[]`, `lastSyncAt`, `lastSyncSummary`, `createdAt`, `updatedAt`).
  - Endpoints:
    - `GET /api/v1/wearables/connections`: Returns user's connections + provider capability metadata (`nativeBridgeRequired: true` for `APPLE_HEALTH` and `HEALTH_CONNECT`) and NEVER returns `accessTokenEncrypted`, `refreshTokenEncrypted`, or any credential secrets.
    - `POST /api/v1/wearables/connections`: Registers/updates a user's connector (`APPLE_HEALTH` / `HEALTH_CONNECT` default to `EXPORT_ONLY` in web PWA mode with honest capability disclosure; `GARMIN` / `FITBIT` / `STRAVA` store optional sanitized account label and server-side encrypted token fields if supplied via server integration, never echoed back).
    - `DELETE /api/v1/wearables/connections/:id`: Owner-scoped disconnect/removal (`ParseUUIDPipe`, `404` cross-user).
  - UI on `/progress` (Activity & Cardio tab) and `/settings` surfaces the explicit disclosure banner: *"Browser PWAs cannot directly access Apple HealthKit or Android Health Connect native OS databases. Export your activity, workouts, or scale data as JSON or CSV and import it below with automatic duplicate protection."*

- **`FR-P6-010` — Normalized JSON/CSV Wearable Sync Import (`POST /api/v1/wearables/import`):**
  - Accepts either structured JSON (`application/json`) OR uploaded CSV/JSON file (`multipart/form-data`, `<= 2 MB`, `500` max records per import batch) specifying `source` (`ActivitySource`: `APPLE_HEALTH | HEALTH_CONNECT | GARMIN | FITBIT | STRAVA | OTHER_WEARABLE`), optional `connectionId`, and normalized records across up to three streams:
    1. `dailyActivities[]` (`date` `YYYY-MM-DD`, `steps` `0..200000`, `activeMinutes?`, `distanceKm?`, `estimatedActiveKcal?`, `includesCardioBurn?`, `externalHash?`) -> routed through Phase 4 `ActivityService.upsertDailyActivity(userId, ...)`.
    2. `cardioSessions[]` (`activityType`, `intensity?`, `startedAt` ISO, `endedAt` ISO, `distanceKm?`, `avgHeartRateBpm?`, `caloriesBurnedOverride?`, `externalHash?`, `allowOverlapOverride?`) -> routed through Phase 4 `ActivityService.logCardioSession(userId, ...)`, preserving `externalHash` uniqueness and `>= 50%` temporal overlap conflict detection (`409` captured per-row as `deduplicated` or `overlapped` without aborting valid non-conflicting rows in the batch).
    3. `weightLogs[]` (`date` `YYYY-MM-DD`, `weight` + `weightUnit` `'KG'|'LB'` normalized to canonical `kg` in `20..400`, `note?`) -> routed through Phase 4 `ProgressService.logWeight(userId, ...)` with `source`.
    4. `workoutSessions[]` (optional completed strength/mixed workouts: `name`, `date` `YYYY-MM-DD`, `duration` `1..600` min, `caloriesBurned?`, `externalHash?`) -> persisted cleanly with `externalHash` deduplication (`WorkoutSession`) and double-count prevention against overlapping `CardioSession`s.
  - Supports `x-idempotency-key` on `POST /api/v1/wearables/import`.
  - Updates `WearableConnection.lastSyncAt` and `lastSyncSummary` upon completion and returns a deterministic summary: `{ source, totalProcessed, imported: { dailyActivities, cardioSessions, weightLogs, workoutSessions }, skipped: { duplicateHash, overlapped, invalid }, items: ImportRowResult[] }`.
  - **Failure Paths:** Unsupported file type or `> 2 MB` (`400`/`413`), `> 500` records (`400`), malformed CSV/JSON (`400`), invalid `connectionId` or cross-user `connectionId` (`404`), CSV formula prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`) stripped/neutralized on string fields.

---

## 4. Non-Functional Requirements (`NFR-P6-001` – `NFR-P6-005`)

| ID | Category | Measurable Requirement |
|---|---|---|
| `NFR-P6-001` | **Provider Parity & Graceful Degradation** | `MockLlmProvider` (`USE_MOCK_AI=true`, `NODE_ENV=test`, or unset `GEMINI_API_KEY`) and `GeminiProvider` conform to identical Zod/DTO schemas for `MEAL_VISION` and `VOICE_FOOD_PARSE`. Missing browser `SpeechRecognition`, `BarcodeDetector`, `Notification`/`PushManager`, or unset server VAPID keys (`isPushConfigured: false`) degrade cleanly to manual/fallback UIs with zero uncaught exceptions. |
| `NFR-P6-002` | **Performance, Upload Caps & AI Quotas** | Deterministic endpoints (`GET /foods/barcode/:code`, `/notifications/*`, `/wearables/connections`) P95 `< 250ms`; `POST /ai/nutrition/analyze-meal` enforces `<= 5 MB` Multer & BFF binary cap (`413`/`400`); `POST /wearables/import` enforces `<= 2 MB` & `<= 500` records (`< 2000ms` P95); AI endpoints enforce `UserThrottlerGuard` (`5–10 req/min`) and `AiUsageLog` daily quotas (`FREE`: `30` req / `50k` tokens; `PRO`: `250` req / `500k` tokens -> `429`). |
| `NFR-P6-003` | **Security, Privacy & BFF Hardening** | Class-level `JwtAuthGuard`, `ParseUUIDPipe`, strict owner scoping (`404` cross-user on private barcode foods, push subscriptions, wearable connections), in-memory magic-byte validation & EXIF stripping on meal photos (not persisted to disk), zero plaintext OAuth tokens in API responses/logs, PII-free push notification bodies, same-origin `notificationclick` path validation, and Next.js BFF `ALLOWED_PROXY_PREFIXES` (`'notifications'`, `'wearables'`) + `SENSITIVE_CACHE_PREFIXES` (`no-store, private`). |
| `NFR-P6-004` | **Mobile-First UX, Accessibility & Anti-Slop** | Zero horizontal overflow (`scrollWidth <= clientWidth` at `390x844`), `>= 44x44px` touch targets, `tabular-nums`, keyboard-accessible modals (`Escape` close, `<label htmlFor>`, `aria-live` status), WCAG 2.2 AA contrast in `dark`/`light`, zero banned blur/gradient clichés, explicit loading/error/empty states. |
| `NFR-P6-005` | **Backward Compatibility & Idempotency** | Zero breaking changes to Phase 0–5 endpoints (`POST /api/v1/ai/nutrition/analyze-meal`, `POST /api/v1/nutrition/meals`, `POST /api/v1/foods/custom`, `ActivityService`, `ProgressService`), additive Prisma migrations only, and `x-idempotency-key` support on `POST /api/v1/wearables/import`, `POST /api/v1/nutrition/meals`, and `POST /api/v1/foods/custom`. |

---

## 5. Testable Acceptance Criteria (`AC-P6-001` – `AC-P6-007`)

1. **`AC-P6-001` — Meal Photo Scan, Upload Validation & Human-in-the-Loop Modal:**
   - **Given** an authenticated user on `/nutrition` uploads a valid JPEG/PNG/WebP meal photo `<= 5 MB`, **When** `POST /api/v1/ai/nutrition/analyze-meal` executes, **Then** magic-byte validation passes, EXIF metadata is stripped before inference, an `AiUsageLog` (`MEAL_VISION`) row is recorded, and **no** `Meal` row is created yet; **And** the UI opens the Review & Edit modal showing `confidence`, `assumptions`, and editable `calories`/`protein`/`carbs`/`fat`/`servingSize`/meal-slot fields; **And** only after clicking Confirm does `POST /api/v1/nutrition/meals` persist the user-edited values; **And** uploading non-image bytes or `> 5 MB` returns `400`/`413`.

2. **`AC-P6-002` — Voice Food Parsing (`Web Speech API` + Fallback Text) & `/coach` Dictation:**
   - **Given** a browser with or without `Web Speech API` (including headless Chromium), **When** the user enters or dictates `"2 rotis and 1 bowl dal tadka for lunch"` and submits `POST /api/v1/ai/nutrition/parse-voice-text`, **Then** the backend returns deterministic catalog-matched + LLM-resolved editable candidates with `confidence`, `assumptions`, and any profile allergen warnings without auto-saving a meal; **And** clicking **"Add to Meal Composer"** populates `MealBuilderForm` on `/nutrition`; **And** on `/coach`, the dictation button cleanly handles unsupported/denied microphone states without blocking text input.

3. **`AC-P6-003` — Barcode Lookup (`EAN-8`/`EAN-13`/`UPC-A`), Scoping & `404` Custom Food Shortcut:**
   - **Given** seeded global barcode foods and user-owned custom barcode foods, **When** `GET /api/v1/foods/barcode/:code` is called with a valid `8..14` digit code (`EAN-8`/`EAN-13`/`UPC-A`), **Then** global or caller-owned items return `200 OK` while another user's private barcode item or an unknown barcode returns `404 Not Found` (`BARCODE_NOT_FOUND`), and malformed codes (e.g., `"abc"`, `"123"`) return `400 Bad Request`; **And** on `/nutrition` "Barcode", manual/USB numeric lookup + `BarcodeDetector` progressive preview render matched items or a `404` `"Create Custom Food with Barcode"` shortcut prefilling `barcode` for `POST /api/v1/foods/custom`.

4. **`AC-P6-004` — Web Push Preferences, Honest `isPushConfigured`, Quiet-Hours Suppression & Privacy:**
   - **Given** an authenticated user on `/settings`, **When** VAPID env vars are unset in local dev, **Then** `GET /api/v1/notifications/config` returns `{ isPushConfigured: false, vapidPublicKey: null }` and UI displays an honest unconfigured badge; **When** `PUT /api/v1/notifications/preferences` saves toggles + `quietHoursStart`/`quietHoursEnd`/`timezone` and a push subscription is registered via `POST /api/v1/notifications/subscriptions`, **Then** cross-user `DELETE /api/v1/notifications/subscriptions/:id` returns `404`, **And** `POST /api/v1/notifications/test` suppresses dispatch (`suppressedByQuietHours: true`) when current user-timezone clock falls inside quiet hours (including midnight wraparound), **And** dispatched push payloads contain zero sensitive biometric/calorie PII.

5. **`AC-P6-005` — Service Worker `push` & `notificationclick` Handling:**
   - **Given** `web-app/public/sw.js` receives a Web Push `push` event, **When** `showNotification` executes and the user triggers `notificationclick`, **Then** the service worker displays generic privacy-preserving notification copy and navigates/focuses strictly to a validated same-origin relative NutriAI route (`/nutrition`, `/workout`, `/progress`, `/coach`, `/settings`, or `/`), rejecting external/protocol-relative URLs.

6. **`AC-P6-006` — Wearable Connectors, Honest PWA Disclosure & Zero Token Leakage:**
   - **Given** an authenticated user on `/settings` or `/progress`, **When** viewing Wearable Connectors (`APPLE_HEALTH`, `HEALTH_CONNECT`, `GARMIN`, `FITBIT`, `STRAVA`), **Then** the UI displays an explicit disclosure that browser PWAs cannot natively access HealthKit / Health Connect IPC and offers normalized JSON/CSV import; **And** `GET/POST /api/v1/wearables/connections` persists connection status/`lastSyncAt`, enforces owner-scoped `DELETE` (`404` cross-user), and never leaks any plaintext OAuth tokens in HTTP responses.

7. **`AC-P6-007` — Normalized Wearable Import Routing & Phase 4 Deduplication Parity:**
   - **Given** an authenticated user submits a normalized JSON or CSV payload (`<= 2 MB`, `<= 500` records) to `POST /api/v1/wearables/import` containing daily steps, cardio sessions, and weigh-ins, **When** the import runs, **Then** records route through Phase 4 `ActivityService` and `ProgressService`, **And** re-importing the same `externalHash` or a cardio session with `>= 50%` temporal overlap is skipped/flagged cleanly in the summary without creating duplicate records or double-counting daily calorie burn, **And** weigh-ins update `WeightLog` in canonical `kg` and sync `UserProfile.currentWeightKg`.
