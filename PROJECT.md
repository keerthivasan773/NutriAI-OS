# NutriAI OS — Master Project Specification

> **Positioning:** *Your Body. Your Goals. Your AI Coach.*  
> **Architecture:** Single authoritative NestJS + Prisma + PostgreSQL backend (`backend/`) serving a mobile-first installable Web PWA (`web-app/`, Next.js App Router + TypeScript + Tailwind CSS). Legacy Flutter client (`nutriai_os/`) remains untouched until PWA parity.

---

## 1. Product Vision

NutriAI OS is an adaptive, evidence-grounded body transformation operating system. It connects daily nutrition, training, body measurements, activity, sleep/recovery, and context-aware AI coaching into a single closed-loop system that prioritizes epistemic honesty—always distinguishing **measured user facts** from **calculated or AI estimates**.

---

## 2. Five Governing Outcomes

Every feature, schema table, API endpoint, and UI screen must trace to at least one governing outcome:

| ID | Governing Outcome | Measurable Signal |
|---|---|---|
| `OUT-01` | **Build muscle** | Progressive overload volume & protein consistency |
| `OUT-02` | **Lose body fat** | Sustainable caloric deficit & 7-day weight/waist trend |
| `OUT-03` | **Improve body composition** | Lean mass preservation / waist-to-weight ratio improvement |
| `OUT-04` | **Improve strength and fitness** | Session completion, PR progression, cardio/activity minutes |
| `OUT-05` | **Maintain long-term consistency** | Multi-week adherence, habit streaks, zero-shame UX |

### Epistemic Honesty & Safety Guardrails (Non-Negotiable)
1. **Measured Facts vs. Estimates:** TDEE, macro targets, body-fat percentages (Navy tape, BIA, caliper, visual), calorie expenditure, and transformation timelines must always carry method labels and uncertainty bands—never presented as clinical DEXA/medical diagnostics.
2. **Medical & Eating Safety:** AI modules and target calculators enforce safe minimum caloric floors and reject medical diagnoses, extreme restriction, unsafe dehydration, or training through acute pain.
3. **No Double-Counting Activity:** Manual cardio logs and future wearable syncs must deduplicate overlapping time windows.

---

## 3. Locked Product & Architecture Decisions

| ID | Decision | Locked Choice | Rationale / Scope Impact |
|---|---|---|---|
| `DEC-01` | **Target Audience** | **Everyone** — beginners to advanced athletes (gym, home, mixed) | Onboarding adapts to experience level (`BEGINNER` / `INTERMEDIATE` / `ADVANCED`) and equipment (`GYM` / `HOME` / `MIXED`). |
| `DEC-02` | **Business Model** | **Freemium** (`FREE` / `PRO` `PlanTier`) | Core manual tracking (onboarding, nutrition, workouts, activity, weight, habits, settings) is `FREE`. Multi-turn AI Coach, AI Transformation Engine, AI Meal Planner, and advanced insights are gated via `PlanTier` + `AiUsageLog` quotas. |
| `DEC-03` | **Mobile Experience** | **Installable Web PWA** (`web-app/`) | Mobile-first Next.js App Router PWA (`manifest.json`, Service Worker offline shell/queue, Add to Home Screen) with `HttpOnly` cookie BFF auth proxy. |
| `DEC-04` | **Authoritative Backend** | **Single NestJS + Prisma API** (`backend/`) | Extend existing `backend/` and 14 existing Prisma models additively; zero duplicate backends or user/auth tables. |
| `DEC-05` | **UI Visual System** | **Dark-First with Light Toggle** | Obsidian/charcoal dark default (`data-theme="dark"`), CSS semantic tokens, `tabular-nums`, `>=44x44px` touch targets, WCAG 2.2 AA contrast. |

---

## 4. Module Inventory (Modules 1–15)

| Module | Name | Primary Outcomes | Target Phase |
|---|---|---|---|
| **M1** | Smart Onboarding & Body Assessment | `OUT-01`–`OUT-05` | Phase 1 (Core), Photos/Baselines in Phase 4 |
| **M2** | AI Body Transformation Engine | `OUT-01`–`OUT-04` | Phase 1 (Initial deterministic TDEE/Macros), Phase 5 (Full Engine) |
| **M3** | Intelligent Nutrition & Calorie Tracking (Global + Indian DB) | `OUT-01`–`OUT-03`, `OUT-05` | Phase 2 (Core), Phase 6 (Photo/Voice/Barcode) |
| **M4** | AI Meal Planner & Smart Substitutions | `OUT-01`–`OUT-03`, `OUT-05` | Phase 2 (Core Swaps), Phase 5 (AI Weekly/Grocery) |
| **M5** | AI Workout Planner, Logger & Progressive Overload | `OUT-01`, `OUT-04`, `OUT-05` | Phase 3 |
| **M6** | AI Workout Assistant | `OUT-01`, `OUT-04` | Phase 5 |
| **M7** | Activity & Lifestyle Tracking (Steps, Cardio, Sleep, Water) | `OUT-02`, `OUT-04`, `OUT-05` | Phase 1 (Water), Phase 4/6 (Steps, Sleep, Wearables) |
| **M8** | Body Transformation Analytics (Weight 7d MA, Measurements, Photos, PRs) | `OUT-01`–`OUT-05` | Phase 4 |
| **M9** | AI Personal Fitness Coach | `OUT-01`–`OUT-05` | Phase 5, Phase 6 (Voice) |
| **M10** | Daily Transformation Dashboard | `OUT-01`–`OUT-05` | Phase 1 (v1), Phase 5 (Full AI Integration) |
| **M11** | Habit & Consistency System | `OUT-05` | Phase 4 (Checklist/Streaks), Phase 6 (Web Push) |
| **M12** | Recovery & Injury Prevention | `OUT-01`, `OUT-04`, `OUT-05` | Phase 4 / Phase 5 |
| **M13** | Reports & Weekly Reviews (PDF Export) | `OUT-01`–`OUT-05` | Phase 5 |
| **M14** | Settings & Personalization | `OUT-05` | Phase 1 (Core), Phase 5/7 (Export/Delete/Notifications) |
| **M15** | Admin & Platform Management | Platform Governance | Phase 1 (RBAC `role` foundation), Phase 7 (Admin Console) |

---

## 5. Phased Roadmap & Current Status (Phases 0–7)

| Phase | Name | Status | Scope & Verified Evidence |
|---|---|---|---|
| **Phase 0** | **Foundation & Alignment** | `COMPLETE & VERIFIED` | Product decisions `DEC-01`–`DEC-05` locked. `web-app/` scaffolded (Next.js 16.4.6, React 19.3.0, Tailwind CSS, TanStack Query, Zustand, Zod, Vitest, BFF `/api/auth/*` + proxy, dark/light tokens, PWA manifest). `backend/` NestJS 11 + Prisma 6 + production `CORS_ALLOWED_ORIGINS` enforcement. |
| **Phase 1** | **Core Platform & Onboarding** | `COMPLETE & VERIFIED` | RBAC `role` (`USER`/`ADMIN`) + `planTier` (`FREE`/`PRO`), Module 1 (Smart Onboarding & Body Assessment), Module 10 (Dashboard v1), Module 14 (Settings & Personalization). Governed by [PRD_PHASE1.md](docs/PRD_PHASE1.md). |
| **Phase 2** | **Nutrition Engine** | `COMPLETE & VERIFIED` | Module 3 (`68` seeded Indian & global foods, household servings `katori`/`roti`/`g`, custom foods/recipes, 6 meal categories, analytics) + Module 4 Core (allergen-filtered macro swaps). |
| **Phase 3** | **Workout Engine** | `COMPLETE & VERIFIED` | Module 5 (`52` seeded exercises, Split Generator, Live Active Workout Logger, Rest Timer, Epley PRs, Progressive Overload Engine). |
| **Phase 4** | **Body Analytics, Activity & Habits** | `COMPLETE & VERIFIED` | Module 7 (Steps, cardio, sleep, deduplication), Module 8 (Weight 7d MA, measurements, EXIF-stripped HMAC-signed private progress photos), Module 11 (Checklist/streaks), Module 12 (Recovery & injury safety). |
| **Phase 5** | **AI Transformation Brain & Coach** | `COMPLETE & VERIFIED` | Module 2 (Full Transformation Engine with Human Authority bounds), Module 4 Advanced (Weekly AI Meal Planner + Grocery List), Module 6 (AI Workout Assistant), Module 9 (Multi-turn AI Coach + Citations), Module 13 (Weekly PDF Reports). |
| **Phase 6** | **Multimodal & Wearables** | `COMPLETE & VERIFIED` | Meal Photo Recognition (`POST /ai/nutrition/analyze-meal`), Voice food/coach parsing, Barcode scanning, SSRF-guarded Web Push notifications, AES-256-GCM encrypted Wearable CSV/JSON sync. |
| **Phase 7** | **Admin Console & Hardening** | `COMPLETE & VERIFIED` | Module 15 (`/admin` RBAC Console for users, food/exercise catalogs, `AiUsageLog` spend, immutable `AdminAuditLog`), `M14` JSON export & password-confirmed soft account deletion, `x-request-id` correlation, full unit/E2E/mobile browser verification. |
| **Phase 8** | **In-App Reports, Google OAuth2 & Motion** | `COMPLETE & VERIFIED` | In-app interactive Weekly Coaching Reports (`GET /reports/weekly/:id`, animated adherence/readiness rings & sparklines, zero PDF UX), Google OAuth2+PKCE Sign-In/Sign-Up (`/api/auth/google/*`, `POST /api/v1/auth/google`, `hasPassword` deletion safety), and GPU-composited reduced-motion-compliant animations across `web-app/`. |
| **Phase 9** | **Google Fit Sync, Sleep Alarms, Grounded AI Vision, OTP & Security** | `COMPLETE & VERIFIED` | Direct Google Fit `fitness.activity.read` daily step sync + Takeout CSV mapper, daily bedtime/wake alarms (`SleepAlarmManager` + Web Audio synthesis + Push bypass), `gemini-2.5-flash` structured vision + `FoodAnalysisVerifier` Atwater checks, mandatory 6-digit OTP verification on both email & Google auth (`/verify-auth`), CSP/body-cap/lockout/JWT `iss`+`aud`+`jti`/logout-all hardening. |

---

## 6. Explicit Non-Goals (Phase 1)
- No duplicate backend or separate auth database outside `backend/`.
- No medical diagnosis, DEXA-equivalent clinical claims, or unverified micronutrient fabrication.
- No Indian Food DB search, Workout Split Generator, Progress Photo uploads, or Multi-turn AI Coach in Phase 1 (scheduled for Phases 2–5).
