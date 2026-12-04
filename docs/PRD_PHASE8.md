# PRD — Phase 8: In-App Weekly Coaching Reports (`M13`), Google OAuth2 Sign-In/Sign-Up (`M14`), & Purposeful Motion System (`M1`–`M15`)

- **PRD ID:** `PRD-NUTRIAI-P8`
- **Version:** `1.0.0`
- **Status:** `APPROVED_GATE_A`
- **Parent Spec:** [PROJECT.md](../PROJECT.md) | **Modules Covered:** `M13` (In-App Weekly Coaching Reports), `M14` (Google OAuth2 Authentication & Adaptive Account Deletion), Cross-App `M1`–`M15` (Purposeful Motion & Data-Driven SVG Graphics)
- **Prior Baselines:** [PRD_PHASE1.md](PRD_PHASE1.md)–[PRD_PHASE7.md](PRD_PHASE7.md) (Phases 0–7 Complete & Verified)
- **Target Codebases:** `backend/` (`NestJS 11`, `Prisma 6.19.3`, `PostgreSQL`) and `web-app/` (`Next.js 16`, `React 19`, `TanStack Query v5`, `Zod v4`, `Tailwind CSS 4`)

---

## 1. Goals, Personas & Scope Boundaries

### 1.1 Outcome Alignment (`OUT-01`–`OUT-05`, `DEC-01`–`DEC-05`)
Phase 8 elevates daily engagement, onboarding friction, and epistemic clarity across the installed Web PWA:
- **In-App Weekly Coaching Reports (`M13` -> `OUT-01`–`OUT-05`):** Replaces the Phase 5 PDF-download-first UX on `/progress` (`WeeklyReportsPanel`) with a rich, expandable, interactive in-app report experience backed by structured `GET /api/v1/reports/weekly` and `GET /api/v1/reports/weekly/:id` responses that explicitly disambiguate **Measured Logs** (`factsUsed`) from **Algorithmic Estimates** (`estimates`, `isClinicalDiagnostic: false`).
- **Google OAuth2 Authentication (`M14` -> `OUT-05`, `DEC-01`):** Adds low-friction `"Continue with Google"` on `/login` and `"Sign up with Google"` on `/register` using server-side OAuth2 Authorization Code + PKCE (`S256`) and verified ID-token mapping into the existing `HttpOnly` cookie session architecture—while honestly reporting unconfigured OAuth environments and cleanly distinguishing `hasPassword: false` users across login and `/settings` account deletion.
- **Purposeful Animations & Motion Graphics (`M1`–`M15` -> `OUT-05`, `DEC-05`):** Upgrades `web-app/` with GPU-only (`transform`, `opacity`, `stroke-dashoffset`) transitions, animated circular progress rings, animated SVG trend sparklines, `tabular-nums` numeric roll-ups, tactile interaction feedback, and a radial countdown ring on the workout `RestTimerBar`, strictly honoring `@media (prefers-reduced-motion: reduce)` and OpenClone Anti-Slop governance.

### 1.2 Target Personas
| Persona ID | Role | Primary Phase 8 Goal |
|---|---|---|
| `PER-01` | General User (`USER`, `FREE`) | Sign up or sign in effortlessly with Google (or email/password), inspect rich weekly coaching reports directly inside `/progress` without downloading PDFs, and delete a Google-only account safely in `/settings` without hitting a broken password prompt. |
| `PER-02` | Pro Subscriber (`USER`, `PRO`) | Review AI-enhanced weekly coaching syntheses, expandable highlights/focus items, and animated adherence/trend visuals in-app with clear Measured vs. Estimated epistemic labels. |
| `PER-03` | Platform Admin / Self-Host Operator (`ADMIN`) | Verify OAuth configuration readiness via `GET /api/auth/google/status`, enforce zero fake-login fallbacks when credentials are absent, and maintain backward compatibility for existing API consumers. |

### 1.3 Scope Boundaries

#### In-Scope (Phase 8)
1. **In-App Weekly Coaching Reports (`backend/src/reports/`, `web-app/src/components/progress/WeeklyReportsPanel.tsx`):**
   - Add `GET /api/v1/reports/weekly/:id` (UUID-validated, owner-scoped `404`) and enrich `GET /api/v1/reports/weekly` + `POST /api/v1/reports/weekly/generate` responses with structured `factsUsed`, `estimates`, `highlights`, `focusNextWeek`, `executiveSummary`, `transformationStatus`, `hasSufficientData`, `generatedByAi`, and explicit `epistemicLabels` (`measuredLogsLabel`, `algorithmicEstimatesLabel`, `isClinicalDiagnostic: false`).
   - Redesign `/progress` -> Weekly Reports tab into an interactive, expandable in-app report viewer with KPI summary strips, visual sparkline/ring indicators, separated Measured Logs vs. Algorithmic Estimates panels, Highlights, and Focus Next Week checklists—removing PDF download from the primary user workflow while preserving `GET /api/v1/reports/weekly/:id/pdf` for backward API compatibility.
2. **Google OAuth2 Login & Sign Up (`backend/src/auth/`, `backend/src/users/`, `web-app/src/app/api/auth/google/*`, `/login`, `/register`, `/settings`):**
   - Additive Prisma schema updates on `User`: nullable `passwordHash String?`, `googleId String? @unique`, `hasPassword Boolean @default(true)` (plus `AuthProvider` enum).
   - Next.js BFF routes: `GET /api/auth/google/status`, `GET /api/auth/google` (PKCE + `state` cookie), `GET /api/auth/google/callback` (code exchange + ID token verification -> `POST /api/v1/auth/google` -> `HttpOnly` `nutriai_access_token`, `nutriai_refresh_token`, `nutriai_user_profile` cookies).
   - Backend `POST /api/v1/auth/google` endpoint mapping verified Google `sub` (`googleId`) + verified email (`email_verified === true`), rejecting `deletedAt !== null`, and distinguishing `hasPassword: false` users cleanly in `POST /api/v1/auth/login` and `DELETE /api/v1/users/me`.
   - `/login`, `/register`, and `/settings` (`AccountPrivacyPanel`) UI updates with honest unconfigured OAuth handling and adaptive passwordless account deletion.
3. **Purposeful Motion & Data-Driven SVG Graphics (`web-app/`):**
   - Shared motion primitives/utilities respecting `prefers-reduced-motion: reduce` and strict GPU-only properties (`transform`, `opacity`, `stroke-dashoffset`).
   - Animated circular progress rings (`MacroRingSummary`, adherence/readiness gauges), animated SVG sparklines (`WeightTrendPanel`, training/weekly report trends), `tabular-nums` numeric roll-ups, tactile button/nav feedback, `RestTimerBar` radial ring, and section/page entrance reveals across `M1`–`M15`.

#### Out-of-Scope (Phase 8)
- Modifying legacy Flutter code (`nutriai_os/`).
- Apple Sign-In, GitHub OAuth, or multi-provider account unlink/merge settings UI beyond automatic verified-email Google linking.
- Payment/billing checkout or deleting legacy `GET /api/v1/reports/weekly/:id/pdf` backend route.
- Decorative background blurs, purple-on-black gradients, or continuous attention-seeking animations prohibited by Anti-Slop rules.

---

## 2. Epistemic Rules, Auth Invariants & Motion Governance

1. **Epistemic Disambiguation (Mandatory):** Weekly Reports MUST label verifiable logged inputs (`weightStartKg`, `weightEndKg`, `weightDeltaKg`, `avgCalories`, `avgProteinG`, `workoutsCompleted`, `totalVolumeKg`, `cardioMinutes`, `avgSteps`, `habitCompletionPct`, `avgReadinessScore`) as **Measured Logs** (`factsUsed`) and derived calculations (`calorieAdherencePct`, `estimatedWorkoutBurnKcal`, `estimatedCardioBurnKcal`) as **Algorithmic Estimates** (`estimates`), always carrying `isClinicalDiagnostic: false`.
2. **Honest OAuth Readiness (Zero Fake Logins):** If `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, or callback URL configuration is missing/invalid, `GET /api/auth/google/status` MUST return `{ configured: false }` and `/login` + `/register` MUST present actionable configuration status without bypassing authentication or mocking a user login.
3. **Password vs. Google-Only Safety (`hasPassword`):** Users created via Google (`hasPassword: false`, `passwordHash: null`) MUST NEVER trigger a `bcrypt.compare(..., null)` runtime exception on email/password login or account deletion; password login returns an explicit `401` directing to Google sign-in, and account deletion uses explicit `"DELETE"` confirmation when `hasPassword: false`.
4. **Anti-Slop Motion Discipline:** Every animation MUST clarify a spatial transition, data progression, or tactile interaction. Only `transform`, `opacity`, and SVG `stroke-dashoffset` may animate; all motion settles cleanly under `@media (prefers-reduced-motion: reduce)`.

---

## 3. Functional Requirements (`FR-P8-001` – `FR-P8-009`)

### 3.1 In-App Weekly Coaching Reports (`M13`: `FR-P8-001` – `FR-P8-003`)
- **`FR-P8-001` — Full Weekly Report Retrieval & Epistemic Payload (`GET /api/v1/reports/weekly` & `GET /api/v1/reports/weekly/:id`):**
  - `GET /api/v1/reports/weekly` (paginated via `limit`) and `GET /api/v1/reports/weekly/:id` (`ParseUUIDPipe`, owner-scoped `404` on missing or cross-user ID) MUST return full structured report payloads containing `id`, `weekStartDate`, `weekEndDate`, `transformationStatus`, `hasSufficientData`, `generatedByAi`, `executiveSummary`, `highlights`, `focusNextWeek`, `factsUsed`, `estimates` (including `isClinicalDiagnostic: false`), `epistemicLabels` (`measuredLogsLabel`, `algorithmicEstimatesLabel`, `clinicalDisclaimer`), and summary numeric fields (`weightStartKg`, `weightEndKg`, `weightDeltaKg`, `avgCalories`, `avgProteinG`, `calorieAdherencePct`, `workoutsCompleted`, `cardioMinutes`, `avgSteps`, `habitCompletionPct`, `avgReadinessScore`).
  - Legacy reports missing nested JSON fields must normalize cleanly from persisted columns without throwing `500`.
- **`FR-P8-002` — Interactive In-App Weekly Report Viewer (`/progress` -> Weekly Reports Tab):**
  - Upgrade `WeeklyReportsPanel.tsx` on `/progress` so users can browse generated weeks, expand/collapse a rich in-app coaching report view (hydrated from `GET /api/v1/reports/weekly/:id` or list detail), and inspect:
    1. Header with week range, `TransformationStatus` badge, and `Verified Week` / `Partial Week` indicator;
    2. Executive Summary & AI/Deterministic attribution;
    3. Unit-aware (`KG`/`LB` from `UserProfile.weightUnit`) KPI strip with animated adherence/readiness indicators;
    4. Explicitly separated **Measured Logs (`factsUsed`)** and **Algorithmic Estimates (`estimates`)** panels plus non-clinical disclaimer (`isClinicalDiagnostic: false`);
    5. **Highlights** and **Focus Next Week** actionable cards.
- **`FR-P8-003` — Replace Primary PDF Download UX & Preserve Backend Compatibility:**
  - Remove `"Download PDF"` from the primary user workflow in `WeeklyReportsPanel.tsx` (replacing `"Weekly Coaching Reports & PDF"` copy with `"Weekly Coaching Reports"` in-app messaging).
  - Keep `GET /api/v1/reports/weekly/:id/pdf` operational on `backend/` (`ReportsController`) for backward API compatibility without breaking existing Phase 5 backend/E2E contracts.

### 3.2 Google Login & Sign Up (`M14`: `FR-P8-004` – `FR-P8-007`)
- **`FR-P8-004` — Google OAuth Configuration Status (`GET /api/auth/google/status`):**
  - Next.js BFF exposes `GET /api/auth/google/status` returning `{ configured: boolean, provider: 'google', missingVars?: string[], message: string }` (never leaking secret values).
  - `/login` renders `"Continue with Google"` and `/register` renders `"Sign up with Google"`. When `configured === false`, the UI disables OAuth submission or displays an actionable setup notice (`GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` required) rather than simulating a login.
- **`FR-P8-005` — Server-Side OAuth2 Authorization Code + PKCE BFF Flow (`GET /api/auth/google` & `GET /api/auth/google/callback`):**
  - `GET /api/auth/google` generates a cryptographically random `state` + PKCE `code_verifier` (`S256` `code_challenge`), stores them in short-lived `HttpOnly`, `SameSite=Lax`, `Max-Age=600` cookies, and redirects to Google's OAuth2 authorization endpoint (`openid email profile`).
  - `GET /api/auth/google/callback` validates `state`, handles user cancellation/provider errors gracefully by redirecting to `/login?error=...`, exchanges `code` + `code_verifier` server-side at Google's token endpoint, sends the `idToken` to backend `POST /api/v1/auth/google`, clears transient PKCE/state cookies, sets standard NutriAI `HttpOnly` auth cookies (`nutriai_access_token`, `nutriai_refresh_token`, `nutriai_user_profile`), and redirects cleanly.
- **`FR-P8-006` — Backend Google Token Verification & Identity Mapping (`POST /api/v1/auth/google`):**
  - Backend verifies the submitted Google `idToken` against Google's public JWKS / token verification (`iss`, `aud === GOOGLE_CLIENT_ID`, `exp`, `sub`, and `email_verified === true`), protected by `ThrottlerGuard`.
  - Identity resolution inside `prisma.$transaction`:
    1. Reject soft-deleted accounts (`deletedAt !== null`) with `401 Unauthorized`.
    2. Look up `User` by `googleId` (`sub`); if found, sign in and issue JWT + rotated `RefreshToken`.
    3. Otherwise look up by normalized verified `email`; if active user exists, link `googleId` without altering `hasPassword` if a password exists, then sign in.
    4. Otherwise create a new `User` (`email`, `name`, `googleId`, `passwordHash: null`, `hasPassword: false`, `role: USER`, `planTier: FREE`), then sign in.
  - `POST /api/v1/auth/login` checks `if (!user.passwordHash)` before calling `bcrypt.compare` and returns `401 Unauthorized` with an explicit message (`"This account uses Google Sign-In. Continue with Google."`).
- **`FR-P8-007` — Adaptive Account Privacy & Deletion (`hasPassword` Awareness on `DELETE /api/v1/users/me` & `/settings`):**
  - `GET /api/v1/users/me/profile` and `AuthService` user responses include `hasPassword: boolean` (derived server-side, never exposing `passwordHash` or `googleId`).
  - `DELETE /api/v1/users/me` (`DeleteMyAccountDto`) supports:
    - `hasPassword === true`: requires valid `currentPassword` verified via `bcrypt.compare` (`401 INVALID_PASSWORD` otherwise).
    - `hasPassword === false`: requires explicit `{ confirmText: "DELETE" }`, then atomically sets `deletedAt = now()`, revokes all `RefreshToken` rows, deactivates `PushSubscription` rows, and purges `WearableConnection.accessTokenEnc`.
  - `AccountPrivacyPanel.tsx` on `/settings` dynamically displays either the **Confirm Current Password** input (`hasPassword === true`) or the **Type DELETE to confirm** input (`hasPassword === false`).

### 3.3 Purposeful Animations & Motion Graphics (`M1`–`M15`: `FR-P8-008` – `FR-P8-009`)
- **`FR-P8-008` — GPU-Only Motion System & Data-Driven SVG Graphics (`web-app/`):**
  - Implement a cohesive motion primitive and CSS keyframe layer in `web-app/` using strictly GPU-composited properties (`transform`, `opacity`, SVG `stroke-dashoffset`) with physics-inspired cubic-bezier easing (`100ms–150ms` tactile feedback, `200ms–320ms` reveals, `400ms–650ms` data SVG draws):
    1. **Page & Section Reveals:** Smooth upward fade/translate entrance on route containers and dashboard/tab panels (`M1`–`M15`).
    2. **Animated Circular Progress Rings:** Smooth `stroke-dashoffset` draw-in and live update transitions for calorie budget (`MacroRingSummary`), weekly calorie adherence, and readiness gauges.
    3. **Animated SVG Trend Sparklines:** Path `stroke-dashoffset` draw-in + endpoint highlight for Weight 7-day Moving Average (`WeightTrendPanel`), training/PR trend curves, and Weekly Report inline sparklines.
    4. **`tabular-nums` Numeric Roll-Ups:** Smooth count-up interpolation for key hero KPIs (calories remaining/consumed, weight delta, readiness score, adherence %) that settles cleanly without layout jitter.
    5. **Tactile Button & Navigation Feedback:** Crisp `active:scale-[0.98]` / focus transitions (`100ms–150ms`) on `ActionButton`, bottom mobile nav items, desktop left rail links, and tab switchers.
    6. **Workout `RestTimerBar` Radial Ring:** Add an SVG radial countdown ring inside `RestTimerBar.tsx` that animates `stroke-dashoffset` smoothly with remaining rest seconds and highlights completion cleanly (`"Ready!"`).
- **`FR-P8-009` — Strict `prefers-reduced-motion` & Anti-Slop Enforcement:**
  - `@media (prefers-reduced-motion: reduce)` CSS rules and a shared React `useReducedMotion()` check MUST disable keyframe reveals, SVG path/ring draw delays, button scale transforms, and JS numeric roll-up intervals (rendering final values immediately in frame 1).
  - Zero prohibited patterns: no generic purple-on-black gradients, no new `backdrop-filter: blur` surfaces, no continuous spinning badges, no floating marketing chips, and no animations on layout properties (`width`, `height`, `top`, `left`, `margin`, `padding`).

---

## 4. Non-Functional Requirements (`NFR-P8-001` – `NFR-P8-004`)

| ID | Category | Measurable Requirement |
|---|---|---|
| `NFR-P8-001` | **OAuth2 & Session Security** | PKCE `S256` + cryptographic `state` validation (`Max-Age=600` `HttpOnly` cookies); strict Google ID token `iss`/`aud`/`exp`/`email_verified` verification; `ThrottlerGuard` (`<= 10 req/min`) on `POST /api/v1/auth/google`; `401` on `deletedAt !== null`; zero tokens, secrets, or `passwordHash` in `localStorage` or API responses. |
| `NFR-P8-002` | **Epistemic Integrity & API Compatibility** | `GET /api/v1/reports/weekly` & `GET /api/v1/reports/weekly/:id` return deterministic JSON matching `WeeklyReport` schema with `factsUsed` vs. `estimates` separation and `isClinicalDiagnostic: false` (`P95 < 250ms`); legacy `/api/v1/reports/weekly/:id/pdf` and email/password auth remain 100% functional. |
| `NFR-P8-003` | **Motion Performance & Accessibility** | Animations strictly restricted to `transform`, `opacity`, and `stroke-dashoffset`; `CLS = 0`; `100%` instant settlement under `prefers-reduced-motion: reduce`; `>= 44x44px` touch targets, `tabular-nums`, WCAG 2.2 AA contrast in `dark` and `light` themes, and zero new anti-slop hits. |
| `NFR-P8-004` | **Verification & Build Parity** | `backend/` (`nest build`, Jest unit suites, live PostgreSQL Supertest Phase 1–8 E2E) and `web-app/` (`tsc --noEmit`, ESLint, Vitest, `next build`, live mobile `390x844` Chrome E2E with `0px` horizontal overflow and `0` console errors) pass cleanly. |

---

## 5. Testable Acceptance Criteria (`AC-P8-001` – `AC-P8-006`)

1. **`AC-P8-001` (In-App Weekly Report API & Epistemic Disambiguation):** `GET /api/v1/reports/weekly` and `GET /api/v1/reports/weekly/:id` return `200` with structured `factsUsed`, `estimates` (`isClinicalDiagnostic: false`), `highlights`, `focusNextWeek`, `executiveSummary`, `transformationStatus`, and `epistemicLabels`; cross-user `GET /api/v1/reports/weekly/:id` returns `404`; legacy `GET /api/v1/reports/weekly/:id/pdf` continues returning `200 application/pdf`.
2. **`AC-P8-002` (Interactive `/progress` Weekly Reports UX):** Generating or selecting a week expands the full structured report interactively inside `/progress` with zero PDF download CTA in primary UX.
3. **`AC-P8-003` (Google OAuth Status, Honest Fallback & PKCE Flow):** `GET /api/auth/google/status` returns `{ configured: false }` when credentials are absent (with honest UI feedback on `/login` and `/register`), and full PKCE + verified Google ID token exchange maps/creates user cleanly and sets `HttpOnly` cookies.
4. **`AC-P8-004` (Google-Only `hasPassword: false` Lifecycle & Account Deletion):** `POST /api/v1/auth/login` rejects passwordless accounts with `401` cleanly without crashing `bcrypt.compare`; `DELETE /api/v1/users/me` supports `confirmText: "DELETE"` solely when `passwordHash === null` and enforces `currentPassword` when `passwordHash !== null`.
5. **`AC-P8-005` (Purposeful Motion & Data SVG Graphics):** Animated progress rings, sparklines, numeric roll-ups, tactile buttons/nav, and `RestTimerBar` radial countdown work across `/` Dashboard, `/nutrition`, `/workout`, and `/progress`.
6. **`AC-P8-006` (Reduced Motion & Mobile `390x844` Parity):** Zero horizontal overflow (`<= 390px`), `0` console errors, instant settlement under `prefers-reduced-motion: reduce`, and all automated builds & test suites passing.
