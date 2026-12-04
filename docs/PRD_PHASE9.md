# PRD — Phase 9: Google Fit Step Sync (`M7`), Sleep & Wake Alarm System (`M11`/`M12`), Grounded AI Food Vision (`M3`), Defense-in-Depth Hardening, & Mandatory OTP Auth Verification (`M14`)

- **PRD ID:** `PRD-NUTRIAI-P9`
- **Version:** `1.0.0`
- **Status:** `APPROVED_GATE_A`
- **Parent Spec:** [PROJECT.md](../PROJECT.md) | **Modules Covered:** `M3` (Grounded AI Meal Photo Analysis), `M7` (Google Fit / Health Connect Step Sync), `M11`/`M12` (Sleep Bedtime & Wake-Up Alarm Notifications), `M14` (Mandatory Auth OTP Verification & Session Control), Cross-Stack Security Hardening
- **Prior Baselines:** [PRD_PHASE1.md](PRD_PHASE1.md)–[PRD_PHASE8.md](PRD_PHASE8.md) (Phases 0–8 Complete & Verified)
- **Target Codebases:** `backend/` (`NestJS 11`, `Prisma 6`, `PostgreSQL`) and `web-app/` (`Next.js 16`, `React 19`, `TanStack Query v5`, `Zod v4`, `Tailwind CSS 4`)

---

## 1. Goals, Personas & Scope Boundaries

### 1.1 Outcome Alignment (`OUT-01`–`OUT-05`, `DEC-01`–`DEC-05`)
Phase 9 closes real-world reliability, epistemic accuracy, and defense-in-depth security gaps across five high-impact areas while strictly upholding `DEC-01`–`DEC-05`, **Epistemic Honesty**, **Zero Fake Telemetry**, and **OpenClone Anti-Slop** governance:

1. **Google Health / Google Fit Step Sync (`M7` -> `OUT-02`, `OUT-04`, `OUT-05`):** Replaces manual-only or passive CSV workflows with real Google Fit OAuth2 + PKCE (`fitness.activity.read`), AES-256-GCM encrypted access/refresh token persistence, live daily bucket synchronization from Google Fitness `dataset:aggregate`, and Google Fit Takeout CSV / Health Connect JSON bundle ingestion into `DailyActivityLog` (`WEARABLE_SYNC`) with overlap/hash deduplication and honest unconfigured fallback (zero synthetic step generation).
2. **Daily Sleep Bedtime & Wake-Up Alarm Notifications (`M11` / `M12` -> `OUT-01`, `OUT-04`, `OUT-05`):** Extends `NotificationPreference` and Web Push dispatch with `SLEEP_BEDTIME` and `WAKE_UP_ALARM` presets, plus an interactive PWA `SleepAlarmManager` featuring synthesized Web Audio chime/bell tones, snooze/dismiss controls, and a direct **Log Sleep** feedback loop feeding `SleepRecoveryLog`.
3. **Accurate, Grounded AI Food Analysis (`M3` -> `OUT-01`–`OUT-03`, `OUT-05`):** Upgrades `AiService.analyzeMealPhoto` and `GeminiProvider` to `gemini-2.5-flash` at `temperature: 0.1` with OpenAPI JSON `responseSchema` and optional `mealHint`, backed by a deterministic `FoodAnalysisVerifier` (full-catalog similarity grounding, Atwater `4/4/9` physics reconciliation, duplicate dish removal, low-confidence flagging, and mandatory `isMockFallback` disclosure).
4. **Advanced Application Security Hardening (Defense-in-Depth -> `DEC-03`, `DEC-04`):** Enforces strict CSP and security headers in `web-app/next.config.ts`, `512kb` JSON/urlencoded body limits in `backend/src/main.ts`, strict JWT `iss`/`aud`/`jti` verification, per-account brute-force lockout (`423`/`429`), timing-safe login verification, `RefreshToken` `ipHash`/`userAgentHash` device tracking, and `POST /api/v1/auth/logout-all`.
5. **Mandatory Verification on Email & Google Auth (`M14` -> `OUT-05`, `DEC-03`, `DEC-04`):** Enforces a 6-digit CSPRNG `AuthVerificationChallenge` OTP across **all** `/register`, `/login`, and `/google` entry points via `EmailDeliveryService` and an HMAC-signed `HttpOnly` `nutriai_auth_challenge` BFF cookie before any JWT or session cookie is ever minted.

---

## 2. Epistemic Honesty, Zero Fake Telemetry & Governance Invariants

1. **Zero Synthetic Wearable Steps:** When Google Fit OAuth credentials (`GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` or `GOOGLE_FIT_*`) are unconfigured, or when a user has not authorized `fitness.activity.read`, the system MUST surface an honest unconfigured/disconnected state and NEVER fabricate synthetic step counts.
2. **Explicit `isMockFallback` Vision Disclosure:** If `AiService.analyzeMealPhoto` executes via `MockLlmProvider` or a non-live fallback path, the response MUST set `isMockFallback: true` and the PWA MUST render a visible non-live preview banner so mock data never silently impersonates live AI vision.
3. **Physics & Catalog Grounding:** Every AI meal photo output MUST pass through `FoodAnalysisVerifier` to reconcile Atwater energy (`4 * protein + 4 * carbs + 9 * fat`), deduplicate repeated dishes, flag low-confidence estimates, and keep `isEstimate: true`.
4. **No Pre-Verification Session Issuance:** `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, and `POST /api/v1/auth/google` MUST NEVER return usable `accessToken` / `refreshToken` credentials or set `nutriai_access_token` / `nutriai_refresh_token` cookies until `AuthVerificationChallenge` is verified via `verify-challenge`.
5. **Strict Production Delivery Fail-Closed:** `EmailDeliveryService` sandbox/log OTP fallback is strictly gated by `NODE_ENV !== 'production'`. In `production`, missing `SMTP`/`Resend` transport configuration MUST fail closed (`503 ServiceUnavailableException`) without logging or returning OTP codes.

---

## 3. Functional Requirements (`FR-P9-001` – `FR-P9-012`)

- **`FR-P9-001` — Google Fit OAuth2 + PKCE Connection & Encrypted Token Persistence:** Extend `WearableProvider` with `GOOGLE_FIT` and `WearableConnection` with `refreshTokenEnc String?`, `tokenExpiresAt DateTime?`. Expose `/api/auth/google-fit/{status,callback}` (`fitness.activity.read`, separate PKCE+state cookie). Encrypt both tokens via AES-256-GCM; never echo raw tokens.
- **`FR-P9-002` — Google Fitness `dataset:aggregate` Sync & Takeout/Health Connect Import:** Implement `POST /api/v1/wearables/google-fit/sync` refreshing expired tokens cleanly and querying daily step buckets into `DailyActivityLog` (`WEARABLE_SYNC`). Enhance `parseWearableCsvPayload` / `POST /api/v1/wearables/import` for Google Fit Takeout CSV & Health Connect JSON step bundles with overlap/hash deduplication and one-tap UI in `/progress` Activity and `/settings` Wearables.
- **`FR-P9-003` — Sleep & Alarm Preferences & Push Dispatch:** Extend `NotificationPreference` (`sleepReminderEnabled`, `sleepBedtime`, `wakeAlarmEnabled`, `wakeAlarmTime`, `sleepAlarmTone`, `snoozeMinutes`). Support `SLEEP_BEDTIME` & `WAKE_UP_ALARM` push templates (wake alarm safely bypasses overnight quiet hours; Service Worker notification actions deep-link cleanly to `/progress`).
- **`FR-P9-004` — Interactive PWA `SleepAlarmManager` & Web Audio Tone Synthesis:** Global scheduler playing Web Audio API synthesized `GENTLE_CHIME` / `SOFT_BELL` (with `SILENT` mode and audio unlock prompt), Snooze (`+N min`), Dismiss, and one-tap **Log Sleep** modal writing directly to `SleepRecoveryLog`.
- **`FR-P9-005` — Structured `gemini-2.5-flash` Vision Upgrade & Optional `mealHint`:** Upgrade `GeminiProvider` default to `gemini-2.5-flash`, `temperature: 0.1`, OpenAPI `responseSchema` enforcement, and untrusted `mealHint` framing (`<= 200` chars).
- **`FR-P9-006` — Deterministic `FoodAnalysisVerifier` & Honest `isMockFallback` Disclosure:** Query all eligible `FoodCatalogItem` rows (no `take: 100` cap), score similarity, deduplicate dishes, enforce Atwater `4/4/9` sanity checks, flag low confidence (`< 0.65`), and expose `isMockFallback: boolean` to the UI.
- **`FR-P9-007` — Edge CSP, Next.js Security Headers & NestJS `512kb` Payload Caps:** Strict `Content-Security-Policy` + security headers in `web-app/next.config.ts` and `512kb` JSON/urlencoded limits in `backend/src/main.ts` (keeping `5MB` multipart image limit).
- **`FR-P9-008` — Strict JWT (`iss`/`aud`/`jti`) & Brute-Force / Timing-Safe Login Protection:** Enforce `iss`/`aud`/`jti` on every access JWT; increment `failedLoginAttempts` (`lockedUntil` 15m after 5 failures -> `423`/`429`); constant-time dummy `bcrypt.compare` against unknown/passwordless accounts.
- **`FR-P9-009` — Refresh Session `ipHash`/`userAgentHash` Tracking & Global Sign-Out (`logout-all`):** Hash client IP/UA into `RefreshToken` rows and expose `POST /api/v1/auth/logout-all` + BFF `/api/auth/logout-all` + `"Sign out all devices"` UI in `/settings`.
- **`FR-P9-010` — `AuthVerificationChallenge` Issuance on `/register`, `/login`, and `/google`:** Issue CSPRNG 6-digit OTP (`salt` + `otpHash`, `10m` TTL, `5` attempts max, `60s` resend cooldown) across all email and Google auth flows instead of pre-verification tokens.
- **`FR-P9-011` — Pluggable `EmailDeliveryService`:** Support Resend / SMTP (`nodemailer`) in production (failing closed with `503` if unconfigured in prod), with non-production sandbox preview strictly gated to `NODE_ENV !== 'production'`.
- **`FR-P9-012` — HMAC-Signed BFF Challenge Cookie & `/verify-auth` Flow:** Bind `challengeId` in `nutriai_auth_challenge` HMAC-signed `HttpOnly` cookie, route all pending sign-ins/sign-ups to `/verify-auth`, verify via `/api/auth/verify` -> `/api/v1/auth/verify-challenge`, and mint active cookies only upon OTP confirmation.

---

## 4. Non-Functional Requirements (`NFR-P9-001` – `NFR-P9-005`) & Acceptance Criteria (`AC-P9-001` – `AC-P9-007`)

- `NFR-P9-001`..`NFR-P9-005`: Cryptographic CSPRNG OTPs & constant-time hash checks, strict CSP without `unsafe-eval` in prod, `512kb` JSON limits, zero synthetic wearable steps, full-catalog AI grounding + Atwater physics checks, `>= 44x44px` mobile touch targets, Web Audio offline alarm chime, and full Phase 1–9 Jest/Vitest/Supertest/Playwright parity.
- `AC-P9-001`..`AC-P9-007`: Verifiable across Google Fit sync & import dedup, Sleep/Wake alarm push & chime/Log Sleep modal, `FoodAnalysisVerifier` & `isMockFallback` banner, Next.js CSP & Nest `512kb` cap, JWT `iss`/`aud`/`jti` + 5-attempt lockout + `logout-all`, mandatory 6-digit OTP across email & Google flows, and `390x844` live mobile verification.
