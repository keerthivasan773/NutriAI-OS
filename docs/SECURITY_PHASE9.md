# NutriAI OS — Phase 9 Security Architecture, STRIDE Threat Model & Hardening Specification

**Scope:** Phase 9 (Verification OTP & Email Pipeline Security, Account Lockout / JWT Claim Pinning / Multi-Session Revocation, Google Fit / Health Connect OAuth & Takeout Data Integrity, Sleep/Wake Alarm & Service Worker Safety, and CSP / NestJS Body Limits / AI Vision `mealHint` & Atwater Hardening)  
**Baseline:** OpenClone 19-Point SaaS Security Baseline & Phases 1–8 Security Continuity (`docs/SECURITY_PHASE8.md`, `docs/SECURITY_PHASE7.md`, `docs/SECURITY_PHASE6.md`)

---

## 1. Assets & Trust Boundaries

1. **Email Verification OTP & Challenge Pipeline (`AuthModule`, Email Transport, Next.js BFF):** 6-digit CSPRNG verification challenges, salted OTP hash persistence, atomic consumption/attempt tracking, resend rate/cooldown governance, `nutriai_auth_challenge` HMAC-signed `HttpOnly` cookie binding, and outbound email header serialization.
2. **Account Lockout, JWT Issuance/Validation & Session Ledger (`backend/src/auth/auth.service.ts`, `backend/src/auth/auth.module.ts`, `backend/src/auth/strategies/jwt.strategy.ts`, `RefreshToken`):** Per-account brute-force lockout (`failedLoginAttempts`, `lockedUntil`), constant-time login comparison, pinned JWT claims (`iss`, `aud`, `jti`, `HS256`), hashed session fingerprints (`ipHash`, `userAgentHash`), and atomic `logout-all`.
3. **Google Fit / Health Connect OAuth & Wearable Import Pipeline (`web-app/src/lib/server/*`, `WearableConnection`, `backend/src/wearables/domain/wearable-crypto-and-csv.ts`, `backend/src/wearables/dto/wearables.dto.ts`):** Minimal-scope Google Fit OAuth (`fitness.activity.read`), dedicated `nutriai_gfit_tx` PKCE+state cookie, AES-256-GCM at-rest encryption of both `accessTokenEnc` and `refreshTokenEnc`, and Takeout/CSV ingestion sanitization.
4. **Sleep/Wake Alarm & Service Worker Surface (`web-app/public/sw.js`, `backend/src/notifications/domain/push-security.ts`, `NotificationsService`):** Alarm notification templates, `notificationclick` / alarm `actions` relative URL routing, clock-skew trigger bounds, and non-blocking IANA timezone validation.
5. **Web Edge Headers, API Body Bounds & AI Vision Pipeline (`web-app/next.config.ts`, `backend/src/main.ts`, `backend/src/ai/ai.controller.ts`, `backend/src/ai/ai.service.ts`, `backend/src/progress/domain/image-sanitizer.ts`):** Strict Next.js `Content-Security-Policy`, NestJS `512kb` JSON/URL-encoded body limit, optional `mealHint` prompt-injection isolation (`UNTRUSTED_USER_HINTS`), unconditional image magic-byte/EXIF stripping, and Atwater caloric consistency bounds.

---

## 2. Pre-Phase-9 Codebase Audit Findings (Remediate in Phase 9 Gate B/C)

1. **Missing OTP Verification Challenge Model & Cookie Binding (`backend/prisma/schema.prisma`, `backend/src/auth/`):** `AuthService.register` activates accounts immediately without email OTP verification.
2. **Login Enumeration & Missing Per-Account Lockout (`backend/src/auth/auth.service.ts`):** `login` short-circuits before `bcrypt.compare` on missing/passwordless accounts; `User` lacks `failedLoginAttempts` & `lockedUntil`.
3. **Unpinned JWT Claims & Missing Session Fingerprints / `logout-all` (`auth.module.ts`, `jwt.strategy.ts`, `RefreshToken`):** Add `iss`/`aud`/`jti` verification, hashed `ipHash`/`userAgentHash`, and `POST /api/v1/auth/logout-all`.
4. **Google Fit OAuth & Wearable Token/Step Gaps:** Add `GOOGLE_FIT`, `refreshTokenEnc`, `decryptWearableToken`, cap daily steps `0..150,000`, and sanitize all Takeout CSV text fields.
5. **Service Worker Alarm Actions & Unbounded IANA Timezone String:** Sanitize alarm notification action targets in `sw.js` and bound `timezone` regex (`<= 64` chars) cleanly.
6. **Missing CSP in `web-app/next.config.ts`, Uncapped JSON Body Limit in `main.ts`, and AI Vision Hardening Gaps:** Add strict CSP headers, `512kb` body cap, `mealHint` untrusted framing, unconditional image EXIF stripping, and Atwater physics consistency bounds.

---

## 3. Comprehensive STRIDE Threat Analysis (5 Phase 9 Vectors)

1. **Verification OTP & Email Pipeline:** CSPRNG `crypto.randomInt`, salted HMAC/scrypt OTP hash storage, 10-min TTL, max 5 attempts invalidation via atomic conditional `UPDATE ... WHERE consumedAt IS NULL AND attempts < 5 AND expiresAt > NOW()`, `>= 60s` resend cooldown & max resend cap, CRLF/NUL stripping across email headers, fail-closed zero OTP leakage when `NODE_ENV=production`, and HMAC-signed `HttpOnly` `nutriai_auth_challenge` cookie binding.
2. **Account Lockout, JWT & Sessions:** Atomic `failedLoginAttempts` increment + `lockedUntil` (`15m` after 5 failures), constant-time dummy `bcrypt.compare` with uniform `401 Invalid credentials`, pinned `iss`/`aud`/`jti` (`HS256`) JWT validation, hashed-only `ipHash`/`userAgentHash` on `RefreshToken`, and atomic `logout-all`.
3. **Google Fit OAuth & Data Integrity:** Dedicated read-only scope `fitness.activity.read`, isolated `nutriai_gfit_tx` PKCE+state cookie bound to caller `userId`, AES-256-GCM encryption for both `accessTokenEnc` & `refreshTokenEnc`, CSV formula-prefix stripping (`=+-@\t\r`), `<= 500` record batches, `0..150,000` step cap, and `WEARABLE_SYNC` dedup.
4. **Sleep/Wake Alarm & Service Worker Safety:** Plain-text alarm truncation, bounded clock-skew & duplicate trigger guards, relative same-origin path allowlisting in `sw.js` `notificationclick`, and bounded ASCII timezone check.
5. **CSP, AI Vision & Body Caps:** Strict `Content-Security-Policy` in `next.config.ts`, NestJS `512kb` JSON/urlencoded limits, `mealHint` wrapped in `UNTRUSTED_USER_HINTS`, unconditional image EXIF stripping, and Atwater `4/4/9` consistency bounds with explicit `isEstimate: true` & `isMockFallback` disclosure.

---

## 4. Mandatory Phase 9 Security Gates (`G9-1` .. `G9-10`)

| Gate ID | Verification Requirement | Status |
|---|---|---|
| **G9-1** | **OTP Entropy, Salted Hash, TTL, Attempts & Atomic Race Protection:** Verification OTPs are generated via 6-digit CSPRNG (`crypto.randomInt`), stored exclusively as salted HMAC-SHA256 or `scrypt` hashes (zero plaintext OTP in DB), expire after 10 minutes, invalidate on 5 failed attempts, enforce resend cooldown & max-resend caps, and use atomic conditional `UPDATE ... WHERE consumedAt IS NULL AND attempts < 5 AND expiresAt > NOW()` preventing parallel race bypass. | `[x]` |
| **G9-2** | **Email CRLF Protection, Zero Prod OTP Leakage & Challenge Cookie Binding:** Outbound email pipeline rejects/strips `\r`, `\n`, and `\0` across all email headers (`To`, `Subject`, `From`, `Reply-To`); zero OTP values are ever returned in API responses or logs when `NODE_ENV=production` (fail-closed); `challengeId` is bound to an HMAC-signed `HttpOnly`, `SameSite=Lax` cookie (`nutriai_auth_challenge`) verified with `timingSafeEqual`. | `[x]` |
| **G9-3** | **Per-Account Lockout & Timing-Safe Anti-Enumeration:** `AuthService.login` enforces `failedLoginAttempts` / `lockedUntil` lockout with atomic increment and reset on success, and executes a constant-time dummy `bcrypt.compare` against unknown, deleted, or passwordless accounts with uniform `401` responses to eliminate email/provider enumeration timing oracles. | `[x]` |
| **G9-4** | **JWT Claim Pinning, Hashed Session Fingerprints & Atomic `logout-all`:** `JwtModule` and `JwtStrategy` strictly pin `iss`, `aud`, `HS256`, `exp`, and non-empty UUID `jti`; `RefreshToken` persists only hashed IP and User-Agent fingerprints (`ipHash`, `userAgentHash` — zero raw IP/UA PII); `POST /api/v1/auth/logout-all` atomically revokes all active `RefreshToken` rows for `@CurrentUser('id')` and clears BFF cookies. | `[x]` |
| **G9-5** | **Google Fit Minimal Scope, Isolated `nutriai_gfit_tx` Cookie & Token Encryption:** Google Fit OAuth requests strictly `https://www.googleapis.com/auth/fitness.activity.read`; uses a dedicated HMAC-signed PKCE+state cookie (`nutriai_gfit_tx`) bound to the authenticated NutriAI `userId` (isolated from login `nutriai_oauth_tx`); encrypts both `accessTokenEnc` and `refreshTokenEnc` at rest via AES-256-GCM; leaks zero raw OAuth tokens to the browser. | `[x]` |
| **G9-6** | **Takeout CSV Formula Injection & Step-Count Sanity Caps:** Wearable/Google Takeout CSV imports sanitize all string cells against leading `=`, `+`, `-`, `@`, `\t`, `\r` and control characters, enforce strict CSV header allowlists and `<= 500` record batch caps, and tighten daily step-count sanity bounds to `0..150,000` (`@Min(0) @Max(150000)`). | `[x]` |
| **G9-7** | **Service Worker Alarm Safety, Relative Route Allowlist & Non-Blocking Timezones:** `web-app/public/sw.js` enforces plain-text truncation/sanitization on alarm notification templates, bounded clock-skew/trigger-window guards preventing duplicate storm loops, and strict relative same-origin allowlisting (`^\/(?![/\\])` + `ALLOWED_NOTIFICATION_ROUTES`) on both `notification.data.url` and alarm `actions`; `isValidIanaTimezone` enforces bounded ASCII pattern (`<= 64` chars) with non-blocking `'UTC'` fallback. | `[x]` |
| **G9-8** | **Strict Next.js CSP & NestJS 512KB JSON Body Limit:** `web-app/next.config.ts` emits strict `Content-Security-Policy` (`default-src 'self'`, `object-src 'none'`, `frame-ancestors 'none'`, `base-uri 'self'`, `form-action 'self'`) and companion hardening headers; `backend/src/main.ts` explicitly enforces a `512kb` JSON and URL-encoded body parser limit against memory exhaustion DoS. | `[x]` |
| **G9-9** | **`mealHint` Prompt-Injection Framing & Image Magic-Byte / EXIF Parity:** `POST /api/v1/ai/nutrition/analyze-meal` validates optional `mealHint` (`@MaxLength(300)`, control-char strip) and wraps it strictly inside `UNTRUSTED_USER_HINTS` with immutable `systemInstruction`; image uploads enforce `5MB` Multer cap, JPEG/PNG/WebP magic-byte & MIME match, and unconditional EXIF/GPS/XMP stripping via `image-sanitizer.ts` prior to vision inference. | `[x]` |
| **G9-10** | **Atwater Sanity Bounds & Human Authority Preservation:** AI Vision meal analysis enforces Atwater energy consistency bounds (`4 * protein + 4 * carbs + 9 * fat` validated/reconciled within tolerance against reported `calories`, alongside per-item & meal macro caps) and preserves `isEstimate: true` requiring explicit user confirmation prior to meal persistence. | `[x]` |
