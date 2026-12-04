-- CreateEnum
CREATE TYPE "WorkoutSplitType" AS ENUM ('PUSH_PULL_LEGS', 'UPPER_LOWER', 'FULL_BODY', 'BRO_SPLIT', 'CUSTOM');

-- CreateEnum
CREATE TYPE "OverloadAction" AS ENUM ('INCREASE_WEIGHT', 'INCREASE_REPS', 'MAINTAIN', 'REDUCE_VOLUME', 'RECOVERY_DELOAD', 'INSUFFICIENT_HISTORY');

-- CreateEnum
CREATE TYPE "PersonalRecordType" AS ENUM ('MAX_WEIGHT', 'ESTIMATED_1RM', 'MAX_VOLUME_SET');

-- CreateTable
CREATE TABLE "ExerciseCatalogItem" (
    "id" UUID NOT NULL,
    "seedKey" TEXT,
    "createdByUserId" UUID,
    "name" TEXT NOT NULL,
    "aliases" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "primaryMuscle" TEXT NOT NULL,
    "secondaryMuscles" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "equipment" TEXT NOT NULL,
    "movementPattern" TEXT NOT NULL,
    "visualCategory" TEXT NOT NULL DEFAULT 'STRENGTH',
    "environment" "TrainingEnvironment"[] DEFAULT ARRAY[]::"TrainingEnvironment"[],
    "difficulty" "ExperienceLevel" NOT NULL DEFAULT 'BEGINNER',
    "instructions" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "defaultSets" INTEGER NOT NULL DEFAULT 3,
    "defaultRepMin" INTEGER NOT NULL DEFAULT 8,
    "defaultRepMax" INTEGER NOT NULL DEFAULT 12,
    "defaultRestSeconds" INTEGER NOT NULL DEFAULT 90,
    "isCompound" BOOLEAN NOT NULL DEFAULT false,
    "isVerified" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ExerciseCatalogItem_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ExerciseCatalogItem_defaultSets_positive" CHECK ("defaultSets" >= 1),
    CONSTRAINT "ExerciseCatalogItem_defaultRest_positive" CHECK ("defaultRestSeconds" >= 15)
);

-- CreateTable
CREATE TABLE "WorkoutPlan" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "splitType" "WorkoutSplitType" NOT NULL,
    "daysPerWeek" INTEGER NOT NULL,
    "environment" "TrainingEnvironment" NOT NULL,
    "experienceLevel" "ExperienceLevel" NOT NULL DEFAULT 'BEGINNER',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WorkoutPlan_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "WorkoutPlan_daysPerWeek_range" CHECK ("daysPerWeek" >= 1 AND "daysPerWeek" <= 7)
);

-- CreateTable
CREATE TABLE "WorkoutPlanDay" (
    "id" UUID NOT NULL,
    "planId" UUID NOT NULL,
    "dayNumber" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "focusMuscles" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "estimatedMinutes" INTEGER NOT NULL DEFAULT 45,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WorkoutPlanDay_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WorkoutPlanExercise" (
    "id" UUID NOT NULL,
    "planDayId" UUID NOT NULL,
    "catalogItemId" UUID,
    "exerciseName" TEXT NOT NULL,
    "muscleGroup" TEXT NOT NULL,
    "equipment" TEXT NOT NULL,
    "movementPattern" TEXT NOT NULL,
    "orderIndex" INTEGER NOT NULL,
    "targetSets" INTEGER NOT NULL,
    "repRangeMin" INTEGER NOT NULL,
    "repRangeMax" INTEGER NOT NULL,
    "restSeconds" INTEGER NOT NULL DEFAULT 90,
    "targetRpe" DOUBLE PRECISION,
    "notes" TEXT,

    CONSTRAINT "WorkoutPlanExercise_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "WorkoutSession" ADD COLUMN "planDayId" UUID;

-- AlterTable
ALTER TABLE "Exercise" ADD COLUMN "catalogItemId" UUID,
ADD COLUMN "restSeconds" INTEGER;

-- AlterTable
ALTER TABLE "PersonalRecord" ADD COLUMN "sessionId" UUID;

-- CreateIndex
CREATE UNIQUE INDEX "ExerciseCatalogItem_seedKey_key" ON "ExerciseCatalogItem"("seedKey");
CREATE INDEX "ExerciseCatalogItem_primaryMuscle_isVerified_idx" ON "ExerciseCatalogItem"("primaryMuscle", "isVerified");
CREATE INDEX "ExerciseCatalogItem_equipment_idx" ON "ExerciseCatalogItem"("equipment");
CREATE INDEX "ExerciseCatalogItem_movementPattern_idx" ON "ExerciseCatalogItem"("movementPattern");
CREATE INDEX "ExerciseCatalogItem_createdByUserId_idx" ON "ExerciseCatalogItem"("createdByUserId");
CREATE INDEX "ExerciseCatalogItem_name_idx" ON "ExerciseCatalogItem"("name");

-- CreateIndex
CREATE INDEX "WorkoutPlan_userId_isActive_idx" ON "WorkoutPlan"("userId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "WorkoutPlanDay_planId_dayNumber_key" ON "WorkoutPlanDay"("planId", "dayNumber");
CREATE INDEX "WorkoutPlanDay_planId_idx" ON "WorkoutPlanDay"("planId");

-- CreateIndex
CREATE INDEX "WorkoutPlanExercise_planDayId_orderIndex_idx" ON "WorkoutPlanExercise"("planDayId", "orderIndex");
CREATE INDEX "WorkoutPlanExercise_catalogItemId_idx" ON "WorkoutPlanExercise"("catalogItemId");

-- CreateIndex
CREATE INDEX "WorkoutSession_userId_date_idx" ON "WorkoutSession"("userId", "date");
CREATE INDEX "WorkoutSession_userId_status_completedAt_idx" ON "WorkoutSession"("userId", "status", "completedAt");
CREATE INDEX "WorkoutSession_planDayId_idx" ON "WorkoutSession"("planDayId");

-- CreateIndex
CREATE INDEX "Exercise_sessionId_idx" ON "Exercise"("sessionId");
CREATE INDEX "Exercise_catalogItemId_idx" ON "Exercise"("catalogItemId");

-- CreateIndex
CREATE INDEX "PersonalRecord_userId_exerciseName_recordType_idx" ON "PersonalRecord"("userId", "exerciseName", "recordType");
CREATE INDEX "PersonalRecord_userId_achievedDate_idx" ON "PersonalRecord"("userId", "achievedDate");

-- AddForeignKey
ALTER TABLE "WorkoutSession" ADD CONSTRAINT "WorkoutSession_planDayId_fkey" FOREIGN KEY ("planDayId") REFERENCES "WorkoutPlanDay"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Exercise" ADD CONSTRAINT "Exercise_catalogItemId_fkey" FOREIGN KEY ("catalogItemId") REFERENCES "ExerciseCatalogItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PersonalRecord" ADD CONSTRAINT "PersonalRecord_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "WorkoutSession"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExerciseCatalogItem" ADD CONSTRAINT "ExerciseCatalogItem_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkoutPlan" ADD CONSTRAINT "WorkoutPlan_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkoutPlanDay" ADD CONSTRAINT "WorkoutPlanDay_planId_fkey" FOREIGN KEY ("planId") REFERENCES "WorkoutPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkoutPlanExercise" ADD CONSTRAINT "WorkoutPlanExercise_planDayId_fkey" FOREIGN KEY ("planDayId") REFERENCES "WorkoutPlanDay"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkoutPlanExercise" ADD CONSTRAINT "WorkoutPlanExercise_catalogItemId_fkey" FOREIGN KEY ("catalogItemId") REFERENCES "ExerciseCatalogItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;
