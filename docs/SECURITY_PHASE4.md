# NutriAI OS — Phase 4 Security Architecture, STRIDE Threat Model & Hardening Specification

**Scope:** Phase 4 Body Analytics, Activity, Recovery & Habits (Modules 7, 8, 11, 12) — Activity & Lifestyle Tracking (`steps`, cardio, `sleepHours`, deduplication), Body Transformation Analytics (Weight 7d MA, `BodyMeasurement`, Private Progress Photos), Habit & Consistency System, Recovery & Injury Prevention (`POST /api/v1/recovery/injury-report`), and `web-app/` BFF Proxy Hardening  
**Baseline:** OpenClone 19-Point SaaS Security Baseline, STRIDE Threat Modeling & Phases 1–3 Security Continuity (`docs/SECURITY_PHASE1.md`, `docs/SECURITY_PHASE2.md`, `docs/SECURITY_PHASE3.md`)

---

## 1. Phase 4 STRIDE Threat Model & Baseline Audit

### 1.1 Assets in Scope
1. **Progress Photos & Private Binary Storage (STRIDE Critical Surface — Module 8):** Highly sensitive user body photographs (`image/jpeg`, `image/png`, `image/webp`) containing potential embedded camera EXIF/GPS/XMP PII, stored privately under server-generated UUID keys and served solely via short-lived HMAC-signed, JWT-authenticated owner endpoints.
2. **Weight Logs, Body Measurements & Trend Analytics (Module 8):** Timestamped `weightKg`, circumferences, body-fat estimates, and 7-day moving average / delta calculations.
3. **Activity & Lifestyle Telemetry (Module 7):** Daily `steps`, cardio/activity sessions, `sleepHours`, sleep quality (`1..5`), and overlap/deduplication state preventing manual + synced double-counting.
4. **Habit & Consistency Records (Module 11):** Daily habit definitions, completion logs, and consistency streaks.
5. **Recovery Check-ins & Injury Reports (Safety-Critical — Module 12):** Readiness scores, Likert wellness ratings (`1..5`), soreness logs, and injury reports (`painSeverity` `1..10`, `sharpPain` flag) requiring strict non-diagnostic boundaries and medical referral guardrails.
6. **`web-app/` BFF Proxy (`web-app/src/lib/server/bff.ts` & `web-app/src/app/api/v1/[...path]/route.ts`):** Cookie-authenticated proxy forwarding `/api/v1/activity/*`, `/api/v1/progress/*`, `/api/v1/habits/*`, and `/api/v1/recovery/*`, including `multipart/form-data` image uploads and binary image downloads.

### 1.2 Pre-Phase-4 Codebase Audit Findings (Remediated in Phase 4 Gate B/C)
1. **BFF Proxy Prefix Blocking (`web-app/src/lib/server/bff.ts`):** `ALLOWED_PROXY_PREFIXES` currently excludes `'activity'`, `'progress'`, `'habits'`, and `'recovery'`.
2. **BFF Sensitive Cache Headers Scope (`web-app/src/app/api/v1/[...path]/route.ts`):** `SENSITIVE_CACHE_PREFIXES` must add `'activity'`, `'progress'`, `'habits'`, and `'recovery'` (`Cache-Control: no-store, private` + `Pragma: no-cache`).
3. **BFF Binary Response Corruption & Unbounded Upload Buffering (`web-app/src/app/api/v1/[...path]/route.ts`):**
   - `handleProxy` currently reads `await backendRes.text()` for every upstream response. Passing binary image payloads (e.g. `GET /api/v1/progress/photos/:photoId/content`) through `.text()` corrupts non-UTF-8 image bytes. Binary responses (`image/*`, `application/octet-stream`) MUST be forwarded via `await backendRes.arrayBuffer()`, preserving `X-Content-Type-Options`, `Content-Security-Policy`, and `Content-Disposition`.
   - `handleProxy` must enforce a pre-buffer upload size ceiling (`<= 6 MB` framing allowance around `5 MB` photos -> `413 Payload Too Large`).
4. **Multipart & EXIF Requirements:** Phase 4 Progress Photo upload must enforce `FileInterceptor('photo', { limits: { fileSize: 5 * 1024 * 1024, files: 1 } })`, strict JPEG/PNG/WebP magic-byte + MIME alignment, and mandatory binary EXIF/GPS/XMP stripping before persistence (`exifStripped: true`).

### 1.3 STRIDE Threat Matrix

| Category | Asset / Component | Threat Scenario | Likelihood / Impact | Required Mitigation & Control |
|---|---|---|---|---|
| **Spoofing (S)** | Phase 4 APIs, Photo Content Endpoint, BFF | Unauthenticated or forged JWT; leaked signed URL replayed by another user; spoofed `userId` in body. | High / Critical | Class-level `@UseGuards(JwtAuthGuard)` on all Phase 4 controllers including photo content delivery; derive `userId` from `@CurrentUser('id')`; bind HMAC photo signature to `(photoId, userId, storageKey, exp)`; `forbidNonWhitelisted: true`. |
| **Tampering (T)** | Photo Upload, Storage Keys, DTOs, Dates | Spoofed `Content-Type: image/jpeg` masking SVG/HTML; traversal via `originalname`; `NaN`/`Infinity`; impossible dates (`2026-02-30`). | High / Critical | Magic-byte check + MIME alignment; server-UUID `storageKey` (ignore `originalname`); EXIF/GPS/XMP binary stripping; `allowNaN: false, allowInfinity: false`; strict UTC calendar validation. |
| **Repudiation (R)** | Photo Upload/Delete, Injury Reports, Activity Edits | Unattributed photo deletion or conflicting duplicate activity writes. | Medium / Medium | Structured security logs (zero biometric/pixel dumps); `x-idempotency-key` + `prisma.$transaction`. |
| **Information Disclosure (I)** | Progress Photos (EXIF GPS + Pixels), Biometrics, Injuries, BFF Cache | EXIF GPS leak in stored/served photos; BOLA/IDOR reading another user's photo, weight log, habit, or injury report; browser/CDN caching private health data. | High / Critical | Binary EXIF/GPS/XMP strip (`exifStripped: true`); private non-webroot vault; `exp <= 300s` HMAC-SHA256 (`timingSafeEqual`) + JWT owner check; `Cache-Control: no-store, private`, `X-Content-Type-Options: nosniff`, `Content-Security-Policy: default-src 'none'`; `HttpExceptionFilter`. |
| **Denial of Service (D)** | Multipart Photo Upload, Trend/History Queries | Memory exhaustion via >5 MB or multi-file bombs on BFF/NestJS; unbounded range queries. | High / High | `FileInterceptor` `5 MB` limit + `files: 1`; BFF `6 MB` payload cap; `ThrottlerGuard` throttling; bounded query windows. |
| **Elevation of Privilege / Safety (E)** | Injury Engine (M12), Trend Analytics (M8), Activity Dedup (M7) | Issuing clinical diagnoses or clearing sharp/severe pain; fabricating `< 2` day trend slopes; double-counting activity calories. | High / Critical (Safety) | Non-diagnostic guardrails & mandatory medical referral warning (`painSeverity >= 7 \|\| sharpPain`); `hasSufficientData: false` for `< 2` logs; server-side overlap/hash deduplication. |

---

## 2. Mandatory Phase 4 Gate B/C Security Checklist (`G4-1` .. `G4-8`)

| Gate ID | Verification Requirement | Status |
|---|---|---|
| **G4-1** | Unauthenticated `/api/v1/activity/*`, `/api/v1/progress/*`, `/api/v1/habits/*`, `/api/v1/recovery/*` -> `401`; class-level `@UseGuards(JwtAuthGuard)` & `@CurrentUser('id')`; BFF permits all 4 prefixes, enforces CSRF origin checks on multipart photo uploads (`403` cross-origin), and blocks traversal (`400`) & unlisted prefixes (`403`). | `[x]` |
| **G4-2** | Progress photo upload (`POST /api/v1/progress/photos`) rejects spoofed non-JPEG/PNG/WebP magic bytes (e.g. SVG/HTML labeled `image/jpeg`) with `400`, enforces `5 MB` limit at Multer & service layer (`413`/`400`), uses server UUID `storageKey`, and strips EXIF/GPS/XMP metadata (`exifStripped: true`). | `[x]` |
| **G4-3** | Progress photo delivery uses private non-webroot storage + short-lived HMAC-SHA256 signed URLs (`exp <= 300s`), `timingSafeEqual` verification, `@UseGuards(JwtAuthGuard)` + owner `userId` check (`403`/`404` on cross-user/expired), `Cache-Control: no-store, private`, `X-Content-Type-Options: nosniff`, `Content-Security-Policy: default-src 'none'`, and binary-safe BFF `arrayBuffer()` forwarding. | `[x]` |
| **G4-4** | BOLA/IDOR isolation verified across weight logs, `BodyMeasurement`, `ProgressPhoto`, activity/cardio logs, habits, recovery check-ins, and injury reports (`403`/`404`); `ParseUUIDPipe` rejects malformed `:id` / `:photoId` (`400`). | `[x]` |
| **G4-5** | Global `ValidationPipe` (`whitelist: true, forbidNonWhitelisted: true`) rejects mass assignment (`userId`, `storageKey`, `exifStripped`); `NaN`, `Infinity`, negatives, and out-of-bounds `weightKg` (`20..400`), `steps` (`0..150000`), `sleepHours` (`0..24`), Likert (`1..5`), and `painSeverity` (`1..10`) return `400 Bad Request`. | `[x]` |
| **G4-6** | Strict `YYYY-MM-DD` calendar validation rejects impossible dates (`2026-02-30`, `2026-13-01`) with `400 Bad Request`; activity deduplication + `x-idempotency-key` inside `prisma.$transaction` prevent duplicate activity/habit/weight writes (`409 Conflict` on payload mismatch). | `[x]` |
| **G4-7** | Injury reports (`POST /api/v1/recovery/injury-report`) and readiness scores never emit medical diagnoses and always include mandatory medical referral disclaimers when `painSeverity >= 7` or `sharpPain: true`; `< 2` weight or activity logs return `hasSufficientData: false` without fake extrapolations. | `[x]` |
| **G4-8** | BFF `/activity/*`, `/progress/*`, `/habits/*`, and `/recovery/*` responses carry `Cache-Control: no-store, private` (`Pragma: no-cache`); DB errors masked via `HttpExceptionFilter`; zero signed URLs or biometric PII in `localStorage` or cookies. | `[x]` |
