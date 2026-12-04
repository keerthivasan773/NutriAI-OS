# NutriAI OS — Session & Specialist Handoff (`HANDOFF.md`)

**Date:** 2026-12-04  
**From:** OpenClone Coordinator (Phases 0–9 Complete & Live-Verified)  
**To:** Engineering / Operations Team  
**Phase / Gate:** Phase 9 Closed -> Production Hardening, Mandatory Auth OTP, Google Fit Steps, Sleep Alarms & Grounded AI Vision Live

> **Docker Port 5432 Operational Note:** `obsidian-lumen-postgres` remains stopped from earlier setup so `nutriai-postgres` owns host port `5432`. `nutriai-postgres` (`5432`), `backend/` (`3000`, `npm run start:prod`), and `web-app/` (`3001`, `next dev` sandbox mode for localhost OTP preview when SMTP/Resend keys are unset; `next build` passes 28/28 routes cleanly) are currently live.

---

## 1. Authoritative Specification Files

1. `PROJECT.md` — Vision, 5 Governing Outcomes, Locked Product Decisions (`DEC-01`–`DEC-05`).
2. `docs/PRD_PHASE1.md`..`docs/PRD_PHASE9.md` — Functional & Non-Functional Requirements + Acceptance Criteria (`AC-P1`–`AC-P9`).
3. `docs/ARCHITECTURE_PHASE1.md`..`docs/ARCHITECTURE_PHASE9.md` — Additive Prisma schema, DTOs, endpoints, deterministic engines, `EmailModule` 2-step OTP challenge, `GOOGLE_FIT` OAuth/sync, Sleep/Wake Alarm synthesizer, grounded `FoodAnalysisVerifier`, and defense-in-depth hardening.
4. `docs/SECURITY_PHASE1.md`..`docs/SECURITY_PHASE9.md` — STRIDE Threat Models, Auth/CORS/CSP/BFF hardening, `AuthVerificationChallenge` OTP security, `nutriai_gfit_tx` OAuth isolation, and verified Gate Security Checklists (`G1`–`G9-10`).

---

## 2. Critical Implementation Invariants

1. **Preserve Existing API & Schema Compatibility:**
   - Existing `/api/v1/{auth,users,foods,nutrition,exercises,workouts,activity,progress,habits,recovery,ai}/*` endpoints remain 100% backward-compatible across `web-app/` and `nutriai_os/`.
2. **Canonical Metric Storage & Unit Display Separation:**
   - Store body weight, measurement lengths, food macros, activity distances, and training weights canonically in metric (`kg`, `cm`, `km`, `g`, `ml`) in PostgreSQL; validate canonical bounds server-side post-conversion before persistence.
3. **Epistemic Honesty & Safety Bounds:**
   - Omitted micronutrients render `--`; Epley 1RM strictly bounded to `1–12` reps; workout & activity calories tagged as estimates (`isCalorieEstimate: true`); `< 2` entries in analytics/overload strictly emit `INSUFFICIENT_HISTORY` / `hasSufficientData: false`; recovery/injury guidance remains strictly non-clinical (`isClinicalDiagnostic: false`).
4. **Offline, Binary BFF & Privacy Integrity:**
   - Store no auth tokens, biometric PII, or signed photo URLs in `localStorage`; Next.js BFF uses binary-safe `arrayBuffer()` forwarding; progress photos are EXIF-stripped, stored outside webroot, and served only via short-lived (`<= 300s`) HMAC-SHA256 owner-verified URLs.

---

## 3. Production & Admin Bootstrap Operations

- **Admin Bootstrap (No Self-Service HTTP Backdoor):** Promote an existing registered user via CLI:
  ```bash
  cd backend && npx ts-node prisma/promote-admin.ts <user-email>
  ```
- **Live Services:**
  - PostgreSQL (`nutriai-postgres`): port `5432`
  - NestJS API (`backend/`): `http://localhost:3000` (`/health`, `/health/readiness`, `/api/v1/*`)
  - Next.js PWA (`web-app/`): `http://localhost:3001` (`/` .. `/admin`, `/settings`)
