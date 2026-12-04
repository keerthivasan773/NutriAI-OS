# PRD — Phase 4: Body Analytics, Activity & Cardio Deduplication, Private Signed-URL Progress Photos, Habits & Recovery/Injury Prevention

- **PRD ID:** `PRD-NUTRIAI-P4`
- **Version:** `1.0.0`
- **Status:** `APPROVED_GATE_A`
- **Parent Spec:** [PROJECT.md](../PROJECT.md) | **Modules Covered:** `M7` (Activity & Lifestyle), `M8` (Body Transformation Analytics & Photos), `M11` (Habit & Consistency System), `M12` (Recovery, Sleep & Injury Prevention), plus `M1` Photo Baselines & `M10` Dashboard v1 Card Hydration
- **Prior Baselines:** [PRD_PHASE1.md](PRD_PHASE1.md), [PRD_PHASE2.md](PRD_PHASE2.md), [PRD_PHASE3.md](PRD_PHASE3.md)
- **Target Codebases:** `backend/` (`NestJS 11`, `Prisma 6.19.3`, `PostgreSQL`) and `web-app/` (`Next.js 16`, `React 19`, `TanStack Query v5`, `Zustand v5`, `Zod v4`)

---

## 1. Phase 4 Goals, Governing Outcomes & Scope

### 1.1 Goals & Outcome Traceability
Phase 4 closes the loop between training/nutrition execution (Phases 1–3) and real-world physiological feedback by shipping verified activity tracking with anti-double-counting deduplication, weight and body measurement trend analytics, privacy-hardened progress photos, non-shaming daily habit streaks, and non-clinical recovery & acute injury guardrails:
- **`OUT-01` (Build muscle):** Correlate body-weight trend, circumference deltas (`chestCm`, `shouldersCm`, `armsCm`, `thighsCm`), Strength PRs, and sleep/soreness recovery signals to ensure sustainable lean mass progression without training through acute injury.
- **`OUT-02` (Lose body fat):** Provide a noise-filtered 7-day rolling weight moving average (`>= 2` entries), waist circumference delta tracking, honest daily steps/cardio MET expenditure estimates without double-counting, and consistent-condition visual progress timelines.
- **`OUT-03` (Improve body composition):** Unify `WeightLog`, existing `BodyMeasurement` circumferences, uncertainty-labeled Navy Tape body-fat estimates, and `FRONT`/`SIDE`/`BACK` photo comparisons in `/progress`.
- **`OUT-04` (Improve strength and fitness):** Track cardio sessions (`WALKING`, `RUNNING`, `CYCLING`, `SWIMMING`, `ROWING`, `HIIT`, `ELLIPTICAL`, `STAIR_CLIMBER`, `SPORTS`, `OTHER`) with distance (`km`), duration, and MET estimates alongside Phase 3 Strength `PersonalRecord` summaries and movement-pattern injury safety warnings.
- **`OUT-05` (Maintain long-term consistency):** Deliver daily `HabitLog` checklists, streaks, 7-day and 30-day completion scores with strictly **non-shaming, constructive messaging**, and honest `< 2` entry insufficient-data states across `/progress` and `/` Dashboard.

### 1.2 Explicit Out-of-Scope (Deferred to Phases 5–7)
- Multi-turn AI Coach threads (`M9`), AI Transformation Engine adaptive calorie re-calibration (`M2` P5), AI Weekly Meal Planner (`M4` P5), AI Workout Assistant (`M6`), Weekly PDF Reports (`M13`) -> Phase 5.
- Wearable OAuth connectors, Web Push VAPID notifications, Multimodal Meal Vision/Voice/Barcode -> Phase 6.
- Admin Console (`M15`) -> Phase 7.

---

## 2. Ubiquitous Language, Canonical Units & Epistemic Rules

1. **Canonical Storage Units (`kg`, `cm`, `km`):** Store weights in `kg`, circumferences in `cm`, and distances in `km` cleanly in PostgreSQL; UI converts based on `UserProfile.weightUnit` (`KG | LB`) and `UserProfile.lengthUnit` (`CM | IN` -> `in` / `mi`), never double-converting.
2. **Weight Trend Minimum Data (`>= 2` Entries):** If `< 2` `WeightLog` rows exist, return `hasSufficientTrendData: false` (`weeklyRateKg: null`, `totalDeltaKg: null`) with honest insufficient-data guidance—zero fabricated deltas or slopes.
3. **Body-Fat Estimation Uncertainty Disclaimer:** Every response/display with `estimatedBodyFatPct` includes `estimationMethod`, `uncertaintyPct`, and `"Estimated body fat (±X.X% via <Method>) — not a clinical DEXA measurement."`.
4. **MET Activity Burn & Deduplication:** All calculated calories carry `isCalorieEstimate: true`. External wearable records enforce `(userId, externalHash)` uniqueness, overlapping `CardioSession` time windows return `409 Conflict` unless explicitly overridden, and overlapping wearable steps/cardio intervals never double-count active burn.
5. **Non-Clinical Recovery & Injury Boundaries:** `SleepRecoveryLog` readiness scores (`0..100`) and movement modifications (`STOP`/`MODIFY`/`PROCEED`) carry explicit non-clinical disclaimers. Reports with `painSeverity >= 7` or `sharpPain: true` set `requiresMedicalAttention: true` with a prominent medical referral disclaimer.
6. **Non-Shaming Habit Copy:** Missed days or reset streaks never show punitive guilt messaging.

---

## 3. Functional Requirements (`FR-P4-001` – `FR-P4-010`)

- **`FR-P4-001` Daily Activity Tracking (`GET/PUT /api/v1/activity/daily`, `GET /api/v1/activity/summary`):** Upserts daily `steps`, `activeMinutes`, `distanceKm`, `stepGoal`, `source`, `externalHash`, computing stride/MET burn (`isCalorieEstimate: true`) and honest `hasSufficientData: daysLogged >= 2` trend summaries.
- **`FR-P4-002` Cardio Sessions & Overlap/Hash Deduplication (`POST/GET /api/v1/activity/cardio`, `DELETE /api/v1/activity/cardio/:sessionId`):** Logs discrete cardio windows, checks `externalHash` uniqueness and `>= 50%` overlap conflicts (`409 Conflict`), and prevents double-counting overlapping wearable step burn.
- **`FR-P4-003` Daily Weight Logs & 7-Day Moving Average (`GET/POST /api/v1/progress/weight`, `DELETE /api/v1/progress/weight/:id`):** Canonical `kg` weigh-ins with rolling 7-day average, linear velocity (`>= 2` entries), and atomic latest-weight sync to `UserProfile.currentWeightKg`.
- **`FR-P4-004` `BodyMeasurement` Deltas & Navy Tape BF% (`GET/POST /api/v1/progress/measurements`, `DELETE /api/v1/progress/measurements/:id`):** Extends existing Phase 1 `BodyMeasurement` queries/logging with latest vs baseline deltas (`>= 2` entries) and uncertainty-labeled Navy Tape BF% computation.
- **`FR-P4-005` Private `ProgressPhoto` Upload, EXIF/GPS Stripping & Short-Lived Signed URLs (`POST/GET /api/v1/progress/photos`, `GET /api/v1/progress/photos/:photoId/file`, `DELETE /api/v1/progress/photos/:photoId`):** `multipart/form-data` capped at `<= 5 MB`, strict JPEG/PNG/WebP magic-byte verification, deterministic binary EXIF/GPS/XMP/COM stripping (`exifStripped: true`), private out-of-webroot storage, `<= 300s` (`180s` default) HMAC-SHA256 signed URLs bound to `userId` (`JwtAuthGuard` + `timingSafeEqual`), `Cache-Control: no-store, private`, and `X-Content-Type-Options: nosniff`.
- **`FR-P4-006` Side-by-Side Photo Comparison & PR Summary (`/progress`):** Angle-matched (`FRONT`/`SIDE`/`BACK`) comparison selector with condition badges, day-gap metadata, nearest-date weight context, and integrated Phase 3 `PersonalRecord` summary.
- **`FR-P4-007` Daily Habits & Streaks (`GET /api/v1/habits/daily`, `POST /api/v1/habits/daily`, `POST /api/v1/habits/toggle`, `GET /api/v1/habits/summary`, `DELETE /api/v1/habits/:id`):** Auto-seeded starter checklist + custom habits, consecutive streaks, 7d/30d adherence `%`, zero-shame messaging.
- **`FR-P4-008` Daily Sleep & Readiness Check-In (`GET/PUT /api/v1/recovery/daily`, `GET/POST /api/v1/recovery/logs`):** Weighted deterministic readiness score (`0..100`) from sleep duration vs target, quality, soreness, stress, and energy, tagged strictly non-clinical.
- **`FR-P4-009` Injury & Pain Reporting (`POST /api/v1/recovery/injury-report`):** Maps `painAreas` + `painSeverity` (`1..10`) + `sharpPain` against `PUSH`/`PULL`/`LEGS`/`CORE`/`CARDIO` movement patterns (`STOP`/`MODIFY`/`PROCEED`) and enforces mandatory medical referral disclaimer when `painSeverity >= 7` or `sharpPain: true`.
- **`FR-P4-010` PWA `/progress` Hub & `/` Dashboard Hydration:** Replace Phase 4 placeholder cards in `web-app/src/app/progress/page.tsx` and `web-app/src/app/page.tsx` with live mobile-first (`390x844`, `>= 44px` targets, `tabular-nums`) UI backed by hardened BFF binary/multipart passthrough.

---

## 4. Acceptance Criteria Summary (`AC-P4-001` – `AC-P4-008`)
- `AC-P4-001`: Activity hash idempotency & cardio time-window overlap returns `409 Conflict` (`>= 50%` overlap) without double-counting daily expenditure.
- `AC-P4-002`: `WeightLog` stores canonical `kg`, renders in `kg`/`lb`, reports insufficient trend for `< 2` entries, and computes 7d MA + weekly rate for `>= 2`.
- `AC-P4-003`: `BodyMeasurement` persists canonical `cm`, computes deltas for `>= 2` entries, and displays Navy Tape `±uncertainty%` disclaimer.
- `AC-P4-004`: Progress photos reject non-image magic bytes (`400`) & `> 5 MB` files (`413`/`400`), strip EXIF/GPS bytes (`exifStripped: true`), issue `<= 300s` signed URLs scoped to `userId` (`403`/`404` on expired/tampered/other user), and stream cleanly through Next.js BFF without UTF-8 corruption.
- `AC-P4-005`: `/progress` supports angle-matched side-by-side comparison and Strength PR display with zero horizontal overflow at `390px`.
- `AC-P4-006`: Habits checklist computes streaks and 7d/30d completion `%` accurately with constructive, non-shaming missed-day copy.
- `AC-P4-007`: Recovery readiness computes deterministic `0..100` classification with non-clinical disclaimer.
- `AC-P4-008`: Injury report (`painSeverity >= 7` or `sharpPain`) flags affected movement patterns (`STOP`/`MODIFY`), sets `requiresMedicalAttention: true`, returns mandatory medical referral disclaimer, and surfaces caution banner on `/`.
