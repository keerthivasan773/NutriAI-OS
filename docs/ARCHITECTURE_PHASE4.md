# NutriAI OS — Phase 4 System Architecture Specification (Modules 7, 8, 11, 12)

**Document ID:** `ARCH-NUTRIAI-PHASE4-001`  
**Status:** Approved for Gate B Implementation  
**Topology:** Modular Monolith (NestJS API + Next.js BFF PWA + PostgreSQL)  
**Scope:** Module 7 (Activity & Cardio), Module 8 (Progress, Weight, Measurements & Private Signed Photos), Module 11 (Daily Habits & Streaks), Module 12 (Sleep, Readiness & Injury Prevention)  
**Compatibility:** Strictly additive over Phases 0–3 (`User`, `UserProfile`, `BodyMeasurement`, `TransformationGoal`, `Nutrition`, `Workouts`, `IdempotencyKey`, `HttpOnly BFF`)

---

## 1. Executive Summary & Architectural Governance

Phase 4 closes the adaptive transformation loop in NutriAI OS by adding four bounded domain modules (`activity`, `progress`, `habits`, `recovery`) to the existing NestJS modular monolith and surfacing their live state across `/progress` and `/` Home Dashboard in the Next.js PWA.

### 1.1 Cross-Cutting Quality & Security Invariants
- **Zero-Trust BFF & Server-Side Ownership:** Every route under `/api/v1/{activity,progress,habits,recovery}/*` enforces `@UseGuards(JwtAuthGuard)` + `where: { userId }` scoping (IDOR/BOLA prevention).
- **Photo Confidentiality & Binary EXIF Strip:** Progress photos are **never** placed under `public/` or served statically. Uploaded images undergo magic-byte validation (`JPEG`/`PNG`/`WebP`), `<= 5 MB` limit at both Multer and service layers, pure-Node binary EXIF/GPS/XMP/COM stripping, and private out-of-web-root storage (`backend/.private_uploads/progress/{userId}/{photoId}.{ext}`). Retrieval (`GET /api/v1/progress/photos/:photoId/file?expires=...&sig=...`) requires **both** an authenticated user session (`JwtAuthGuard` owner match) **and** a valid HMAC-SHA256 `<= 300s` (`180s` default) signature verified with `crypto.timingSafeEqual`, returning `Cache-Control: no-store, private`, `X-Content-Type-Options: nosniff`, and `Content-Security-Policy: default-src 'none'`.
- **BFF Binary & Multipart Passthrough:** `web-app/src/app/api/v1/[...path]/route.ts` uses `backendRes.arrayBuffer()` (not `.text()`) and a `<= 6 MB` pre-buffer upload cap for multipart payloads, preserving boundary headers and image response headers.
- **Honest Analytics & Medical Boundaries:** `< 2` weight/activity/habit/measurement entries return explicit insufficient-data states (`hasSufficientData: false`, `insufficientData: true`, zero fake trends). Readiness heuristics & injury reports strictly avoid medical diagnoses and always attach non-clinical disclaimers plus mandatory medical referral banners when `painSeverity >= 7` or `sharpPain: true`.

---

## 2. System Topology

```mermaid
flowchart TD
    subgraph Client["Next.js PWA (/progress, /)"]
        Home["Home Dashboard (/)"]
        ProgressUI["Progress Workspace (/progress)"]
        Phase4Hooks["use-phase4.ts (TanStack Query + x-idempotency-key)"]
    end

    subgraph BFF["Next.js Server BFF"]
        ProxyRoute["/api/v1/[...path]/route.ts (CSRF, Cookie->JWT, ArrayBuffer Passthrough, no-store)"]
        BffGuard["bff.ts (ALLOWED_PROXY_PREFIXES + Path Traversal Guard)"]
    end

    subgraph NestAPI["NestJS Backend (backend/src)"]
        AuthGuard["JwtAuthGuard + ThrottlerGuard + ValidationPipe"]
        ActivityMod["ActivityModule (/api/v1/activity/*)"]
        ProgressMod["ProgressModule (/api/v1/progress/*)"]
        HabitsMod["HabitsModule (/api/v1/habits/*)"]
        RecoveryMod["RecoveryModule (/api/v1/recovery/*)"]
        Idemp["IdempotencyService"]
        StorageAdapter["LocalPrivatePhotoStorageService"]
    end

    subgraph Infra["Persistence"]
        PG[("PostgreSQL (Prisma ORM)")]
        Disk[("backend/.private_uploads/progress/{userId}/{photoId}.{ext}")]
    end

    Home --> Phase4Hooks
    ProgressUI --> Phase4Hooks
    Phase4Hooks --> ProxyRoute
    ProxyRoute --> BffGuard
    ProxyRoute --> AuthGuard
    AuthGuard --> ActivityMod
    AuthGuard --> ProgressMod
    AuthGuard --> HabitsMod
    AuthGuard --> RecoveryMod
    ActivityMod --> Idemp
    ProgressMod --> Idemp
    HabitsMod --> Idemp
    RecoveryMod --> Idemp
    ActivityMod --> PG
    ProgressMod --> PG
    HabitsMod --> PG
    RecoveryMod --> PG
    ProgressMod --> StorageAdapter
    StorageAdapter --> Disk
```

---

## 3. Additive Prisma Schema (`backend/prisma/schema.prisma`)

All additions are **100% additive**. Existing Phase 0–3 models (`BodyMeasurement`, `UserProfile`, `WorkoutSession`, etc.) remain intact.

### 3.1 New Enums

```prisma
enum ActivitySource {
  MANUAL
  APPLE_HEALTH
  HEALTH_CONNECT
  GARMIN
  STRAVA
  FITBIT
  OTHER_WEARABLE
}

enum CardioActivityType {
  WALKING
  RUNNING
  CYCLING
  SWIMMING
  ROWING
  HIIT
  ELLIPTICAL
  STAIR_CLIMBER
  SPORTS
  OTHER
}

enum CardioIntensity {
  LIGHT
  MODERATE
  VIGOROUS
  MAX_EFFORT
}

enum ProgressPhotoAngle {
  FRONT
  SIDE
  BACK
}

enum ReadinessRecommendation {
  TRAIN_AS_PLANNED
  TRAIN_LIGHT
  ACTIVE_RECOVERY
  REST_DAY
}
```

### 3.2 Additive Relations on `User`
```prisma
  dailyActivityLogs  DailyActivityLog[]
  cardioSessions     CardioSession[]
  weightLogs         WeightLog[]
  progressPhotos     ProgressPhoto[]
  habitLogs          HabitLog[]
  sleepRecoveryLogs  SleepRecoveryLog[]
```

### 3.3 New Models

```prisma
model DailyActivityLog {
  id                  String         @id @default(uuid()) @db.Uuid
  userId              String         @db.Uuid
  date                DateTime       @db.Date
  steps               Int            @default(0)
  activeMinutes       Int            @default(0)
  distanceKm          Float?
  estimatedActiveKcal Float          @default(0)
  stepGoal            Int            @default(8000)
  source              ActivitySource @default(MANUAL)
  externalHash        String?
  notes               String?
  createdAt           DateTime       @default(now())
  updatedAt           DateTime       @updatedAt

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([userId, date])
  @@index([userId, date])
}

model CardioSession {
  id                    String             @id @default(uuid()) @db.Uuid
  userId                String             @db.Uuid
  date                  DateTime           @db.Date
  activityType          CardioActivityType
  intensity             CardioIntensity    @default(MODERATE)
  startedAt             DateTime
  endedAt               DateTime
  durationMinutes       Int
  distanceKm            Float?
  avgHeartRateBpm       Int?
  metValue              Float
  caloriesBurned        Float
  isCalorieEstimate     Boolean            @default(true)
  source                ActivitySource     @default(MANUAL)
  externalHash          String?
  dedupedFromSessionId  String?            @db.Uuid
  notes                 String?
  createdAt             DateTime           @default(now())
  updatedAt             DateTime           @updatedAt

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([userId, externalHash])
  @@index([userId, date])
  @@index([userId, startedAt, endedAt])
}

model WeightLog {
  id        String         @id @default(uuid()) @db.Uuid
  userId    String         @db.Uuid
  date      DateTime       @db.Date
  loggedAt  DateTime       @default(now())
  weightKg  Float
  source    ActivitySource @default(MANUAL)
  note      String?
  createdAt DateTime       @default(now())
  updatedAt DateTime       @updatedAt

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([userId, date])
  @@index([userId, loggedAt])
}

model ProgressPhoto {
  id              String             @id @default(uuid()) @db.Uuid
  userId          String             @db.Uuid
  takenDate       DateTime           @db.Date
  angle           ProgressPhotoAngle
  storageKey      String             @unique
  mimeType        String
  sizeBytes       Int
  sha256          String
  exifStripped    Boolean            @default(true)
  lightingNote    String?
  poseNote        String?
  isFastedMorning Boolean            @default(false)
  createdAt       DateTime           @default(now())
  updatedAt       DateTime           @updatedAt

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId, takenDate])
  @@index([userId, angle, takenDate])
}

model HabitLog {
  id          String   @id @default(uuid()) @db.Uuid
  userId      String   @db.Uuid
  date        DateTime @db.Date
  habitKey    String
  label       String
  targetValue Float?
  actualValue Float?
  unit        String?
  completed   Boolean  @default(false)
  completedAt DateTime?
  notes       String?
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([userId, date, habitKey])
  @@index([userId, date])
  @@index([userId, habitKey, date])
}

model SleepRecoveryLog {
  id                      String                  @id @default(uuid()) @db.Uuid
  userId                  String                  @db.Uuid
  date                    DateTime                @db.Date
  sleepHours              Float
  sleepQuality            Int
  sorenessScore           Int
  stressScore             Int
  energyScore             Int
  restingHeartRateBpm     Int?
  painAreas               String[]                @default([])
  painSeverity            Int?
  sharpPain               Boolean                 @default(false)
  readinessScore          Int
  recommendation          ReadinessRecommendation
  movementGuidance        Json
  requiresMedicalAttention Boolean                @default(false)
  disclaimer              String
  notes                   String?
  createdAt               DateTime                @default(now())
  updatedAt               DateTime                @updatedAt

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([userId, date])
  @@index([userId, date])
}
```

---

## 4. Backend Modules & Contracts (`backend/src/`)

### 4.1 `ActivityModule` (`/api/v1/activity`)
- `GET /api/v1/activity/daily?date=YYYY-MM-DD`: Daily steps + cardio sessions + MET expenditure summary (`isCalorieEstimate: true`) + deduplicated total active kcal (avoiding double-counting overlapping `CardioSession` / `DailyActivityLog` wearable intervals).
- `PUT /api/v1/activity/daily` (`x-idempotency-key`): Upsert daily steps, active minutes, distance, goal, source, optional `externalHash`.
- `POST /api/v1/activity/cardio` (`x-idempotency-key`): Log discrete `CardioSession` with deterministic MET calculation, canonical wearable hash uniqueness (`409` duplicate reject), and `>= 50%` time-window overlap detection (`409 OVERLAPPING_CARDIO_SESSION` unless `allowOverlapOverride: true`).
- `GET /api/v1/activity/cardio?limit=&offset=&startDate=&endDate=` & `DELETE /api/v1/activity/cardio/:sessionId` (`ParseUUIDPipe`).
- `GET /api/v1/activity/summary?range=7d|30d`: Activity trends (`hasSufficientData: daysLogged >= 2`).

### 4.2 `ProgressModule` (`/api/v1/progress`)
- `GET /api/v1/progress/overview?range=30d|90d`: Aggregated weight summary, measurement deltas, photo count, and PR count.
- `GET /api/v1/progress/weight?range=7d|30d|90d|all`: Chronological daily weight series with server-computed `rolling7dAvgKg` + linear rate (`hasSufficientTrendData: count >= 2`).
- `POST /api/v1/progress/weight` (`x-idempotency-key`): Canonical `KG` persistence (converts optional `weightUnit: 'LB'` at ingest), atomically updates `UserProfile.currentWeightKg` if chronological latest.
- `DELETE /api/v1/progress/weight/:id` (`ParseUUIDPipe`): Deletes weigh-in and re-syncs `UserProfile.currentWeightKg` to next latest log if present.
- `GET /api/v1/progress/measurements?limit=20` & `POST /api/v1/progress/measurements` (`x-idempotency-key`) & `DELETE /api/v1/progress/measurements/:id` (`ParseUUIDPipe`): Reads/logs `BodyMeasurement` (`cm`/`in` conversion, Navy Tape estimate with `uncertaintyPct`), returning baseline vs latest deltas (`hasSufficientData: count >= 2`).
- `POST /api/v1/progress/photos` (`FileInterceptor('photo', { limits: { fileSize: 5 * 1024 * 1024, files: 1 } })`, `ThrottlerGuard`): Strict JPEG/PNG/WebP magic-byte check, binary EXIF/GPS/XMP/COM stripping (`exifStripped: true`), private out-of-webroot UUID storage, returns metadata + `180s` signed URL.
- `GET /api/v1/progress/photos?angle=FRONT|SIDE|BACK`: Lists user's private photos with freshly minted `180s` HMAC-SHA256 signed URLs (`/api/v1/progress/photos/:photoId/file?expires=...&sig=...`).
- `GET /api/v1/progress/photos/:photoId/file?expires=&sig=` (`JwtAuthGuard` + `ParseUUIDPipe`): Verifies `expires` (`exp <= now + 300`), owner match, and constant-time `timingSafeEqual` signature; streams clean bytes with `Cache-Control: no-store, private`, `Pragma: no-cache`, `X-Content-Type-Options: nosniff`, `Content-Security-Policy: default-src 'none'`.
- `DELETE /api/v1/progress/photos/:photoId` (`ParseUUIDPipe`): Deletes DB row + private file atomically.

### 4.3 `HabitsModule` (`/api/v1/habits`)
- `GET /api/v1/habits/daily?date=YYYY-MM-DD`: Returns daily habit checklist (auto-seeding default habits uncompleted for today if empty, preserving honest `completed: false` state), consecutive streaks, and 7-day completion score without shaming language.
- `POST /api/v1/habits/daily` & `POST /api/v1/habits/toggle` (`x-idempotency-key`): Upserts habit state and returns updated streak & non-shaming encouragement milestone.
- `GET /api/v1/habits/summary?range=7d|30d` & `DELETE /api/v1/habits/:id`.

### 4.4 `RecoveryModule` (`/api/v1/recovery`)
- `GET /api/v1/recovery/logs?range=7d|30d&date=YYYY-MM-DD`: Returns sleep/soreness/readiness history (`hasSufficientData: daysLogged >= 2`) + non-clinical disclaimer.
- `POST /api/v1/recovery/logs` & `PUT /api/v1/recovery/daily` (`x-idempotency-key`): Upserts `SleepRecoveryLog`, computes deterministic `readinessScore` (`0..100`), `recommendation`, `movementGuidance`, `requiresMedicalAttention` (`painSeverity >= 7 || sharpPain`), and non-clinical disclaimer.
- `POST /api/v1/recovery/injury-report` (`x-idempotency-key`): Reports acute/persistent pain areas (`painAreas`, `painSeverity`, `sharpPain`, `notes`), maps affected patterns (`PUSH`, `PULL`, `LEGS`, `CORE`, `CARDIO`) to `STOP`/`MODIFY`, persists/updates the day's recovery log, and always emits the mandatory non-diagnostic medical referral disclaimer when `painSeverity >= 7` or `sharpPain: true`.

---

## 5. Web PWA & BFF Proxy Updates (`web-app/`)

- `web-app/src/lib/server/bff.ts`: Add `'activity'`, `'progress'`, `'habits'`, `'recovery'` to `ALLOWED_PROXY_PREFIXES`.
- `web-app/src/app/api/v1/[...path]/route.ts`: Add those 4 prefixes to `SENSITIVE_CACHE_PREFIXES`; enforce a `6 MB` payload cap before buffering; replace `backendRes.text()` with binary-safe `backendRes.arrayBuffer()` and forward `X-Content-Type-Options`, `Content-Security-Policy`, and `Content-Disposition`.
- `web-app/src/lib/progress-math.ts`, `web-app/src/hooks/use-phase4.ts`, `web-app/src/components/progress/*` (`WeightTrendPanel`, `MeasurementsPanel`, `ProgressPhotosPanel`, `ActivityCardioPanel`, `HabitsRecoveryPanel`), `web-app/src/app/progress/page.tsx`, and live Phase 4 tiles in `web-app/src/app/page.tsx`.
