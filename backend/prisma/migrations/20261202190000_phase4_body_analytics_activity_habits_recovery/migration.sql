-- CreateEnum
CREATE TYPE "ActivitySource" AS ENUM ('MANUAL', 'APPLE_HEALTH', 'HEALTH_CONNECT', 'GARMIN', 'STRAVA', 'FITBIT', 'OTHER_WEARABLE');

-- CreateEnum
CREATE TYPE "CardioActivityType" AS ENUM ('WALKING', 'RUNNING', 'CYCLING', 'SWIMMING', 'ROWING', 'HIIT', 'ELLIPTICAL', 'STAIR_CLIMBER', 'SPORTS', 'OTHER');

-- CreateEnum
CREATE TYPE "CardioIntensity" AS ENUM ('LIGHT', 'MODERATE', 'VIGOROUS', 'MAX_EFFORT');

-- CreateEnum
CREATE TYPE "ProgressPhotoAngle" AS ENUM ('FRONT', 'SIDE', 'BACK');

-- CreateEnum
CREATE TYPE "ReadinessRecommendation" AS ENUM ('TRAIN_AS_PLANNED', 'TRAIN_LIGHT', 'ACTIVE_RECOVERY', 'REST_DAY');

-- CreateTable
CREATE TABLE "DailyActivityLog" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "date" DATE NOT NULL,
    "steps" INTEGER NOT NULL DEFAULT 0,
    "activeMinutes" INTEGER NOT NULL DEFAULT 0,
    "distanceKm" DOUBLE PRECISION,
    "estimatedActiveKcal" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "stepGoal" INTEGER NOT NULL DEFAULT 8000,
    "includesCardioBurn" BOOLEAN NOT NULL DEFAULT false,
    "source" "ActivitySource" NOT NULL DEFAULT 'MANUAL',
    "externalHash" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DailyActivityLog_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "DailyActivityLog_steps_nonneg" CHECK ("steps" >= 0),
    CONSTRAINT "DailyActivityLog_activeMinutes_nonneg" CHECK ("activeMinutes" >= 0),
    CONSTRAINT "DailyActivityLog_kcal_nonneg" CHECK ("estimatedActiveKcal" >= 0)
);

-- CreateTable
CREATE TABLE "CardioSession" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "date" DATE NOT NULL,
    "activityType" "CardioActivityType" NOT NULL,
    "intensity" "CardioIntensity" NOT NULL DEFAULT 'MODERATE',
    "startedAt" TIMESTAMP(3) NOT NULL,
    "endedAt" TIMESTAMP(3) NOT NULL,
    "durationMinutes" INTEGER NOT NULL,
    "distanceKm" DOUBLE PRECISION,
    "avgHeartRateBpm" INTEGER,
    "metValue" DOUBLE PRECISION NOT NULL,
    "caloriesBurned" DOUBLE PRECISION NOT NULL,
    "isCalorieEstimate" BOOLEAN NOT NULL DEFAULT true,
    "source" "ActivitySource" NOT NULL DEFAULT 'MANUAL',
    "externalHash" TEXT,
    "dedupedFromSessionId" UUID,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CardioSession_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "CardioSession_duration_positive" CHECK ("durationMinutes" > 0),
    CONSTRAINT "CardioSession_window_valid" CHECK ("endedAt" > "startedAt"),
    CONSTRAINT "CardioSession_kcal_nonneg" CHECK ("caloriesBurned" >= 0)
);

-- CreateTable
CREATE TABLE "WeightLog" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "date" DATE NOT NULL,
    "loggedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "weightKg" DOUBLE PRECISION NOT NULL,
    "source" "ActivitySource" NOT NULL DEFAULT 'MANUAL',
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WeightLog_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "WeightLog_weightKg_range" CHECK ("weightKg" >= 20 AND "weightKg" <= 400)
);

-- CreateTable
CREATE TABLE "ProgressPhoto" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "takenDate" DATE NOT NULL,
    "angle" "ProgressPhotoAngle" NOT NULL,
    "storageKey" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "sha256" TEXT NOT NULL,
    "exifStripped" BOOLEAN NOT NULL DEFAULT true,
    "lightingNote" TEXT,
    "poseNote" TEXT,
    "isFastedMorning" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProgressPhoto_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ProgressPhoto_sizeBytes_range" CHECK ("sizeBytes" > 0 AND "sizeBytes" <= 5242880),
    CONSTRAINT "ProgressPhoto_exifStripped_true" CHECK ("exifStripped" = true)
);

-- CreateTable
CREATE TABLE "HabitLog" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "date" DATE NOT NULL,
    "habitKey" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "targetValue" DOUBLE PRECISION,
    "actualValue" DOUBLE PRECISION,
    "unit" TEXT,
    "completed" BOOLEAN NOT NULL DEFAULT false,
    "completedAt" TIMESTAMP(3),
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HabitLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SleepRecoveryLog" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "date" DATE NOT NULL,
    "sleepHours" DOUBLE PRECISION NOT NULL,
    "sleepQuality" INTEGER NOT NULL,
    "sorenessScore" INTEGER NOT NULL,
    "stressScore" INTEGER NOT NULL,
    "energyScore" INTEGER NOT NULL,
    "restingHeartRateBpm" INTEGER,
    "painAreas" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "painSeverity" INTEGER,
    "sharpPain" BOOLEAN NOT NULL DEFAULT false,
    "readinessScore" INTEGER NOT NULL,
    "recommendation" "ReadinessRecommendation" NOT NULL,
    "movementGuidance" JSONB NOT NULL,
    "requiresMedicalAttention" BOOLEAN NOT NULL DEFAULT false,
    "disclaimer" TEXT NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SleepRecoveryLog_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "SleepRecoveryLog_sleepHours_range" CHECK ("sleepHours" >= 0 AND "sleepHours" <= 24),
    CONSTRAINT "SleepRecoveryLog_likert_range" CHECK ("sleepQuality" BETWEEN 1 AND 5 AND "sorenessScore" BETWEEN 1 AND 5 AND "stressScore" BETWEEN 1 AND 5 AND "energyScore" BETWEEN 1 AND 5),
    CONSTRAINT "SleepRecoveryLog_readiness_range" CHECK ("readinessScore" BETWEEN 0 AND 100)
);

-- CreateIndex
CREATE UNIQUE INDEX "DailyActivityLog_userId_date_key" ON "DailyActivityLog"("userId", "date");
CREATE INDEX "DailyActivityLog_userId_date_idx" ON "DailyActivityLog"("userId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "CardioSession_userId_externalHash_key" ON "CardioSession"("userId", "externalHash");
CREATE INDEX "CardioSession_userId_date_idx" ON "CardioSession"("userId", "date");
CREATE INDEX "CardioSession_userId_startedAt_endedAt_idx" ON "CardioSession"("userId", "startedAt", "endedAt");

-- CreateIndex
CREATE UNIQUE INDEX "WeightLog_userId_date_key" ON "WeightLog"("userId", "date");
CREATE INDEX "WeightLog_userId_loggedAt_idx" ON "WeightLog"("userId", "loggedAt");

-- CreateIndex
CREATE UNIQUE INDEX "ProgressPhoto_storageKey_key" ON "ProgressPhoto"("storageKey");
CREATE INDEX "ProgressPhoto_userId_takenDate_idx" ON "ProgressPhoto"("userId", "takenDate");
CREATE INDEX "ProgressPhoto_userId_angle_takenDate_idx" ON "ProgressPhoto"("userId", "angle", "takenDate");

-- CreateIndex
CREATE UNIQUE INDEX "HabitLog_userId_date_habitKey_key" ON "HabitLog"("userId", "date", "habitKey");
CREATE INDEX "HabitLog_userId_date_idx" ON "HabitLog"("userId", "date");
CREATE INDEX "HabitLog_userId_habitKey_date_idx" ON "HabitLog"("userId", "habitKey", "date");

-- CreateIndex
CREATE UNIQUE INDEX "SleepRecoveryLog_userId_date_key" ON "SleepRecoveryLog"("userId", "date");
CREATE INDEX "SleepRecoveryLog_userId_date_idx" ON "SleepRecoveryLog"("userId", "date");

-- AddForeignKey
ALTER TABLE "DailyActivityLog" ADD CONSTRAINT "DailyActivityLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CardioSession" ADD CONSTRAINT "CardioSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WeightLog" ADD CONSTRAINT "WeightLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProgressPhoto" ADD CONSTRAINT "ProgressPhoto_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "HabitLog" ADD CONSTRAINT "HabitLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SleepRecoveryLog" ADD CONSTRAINT "SleepRecoveryLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
