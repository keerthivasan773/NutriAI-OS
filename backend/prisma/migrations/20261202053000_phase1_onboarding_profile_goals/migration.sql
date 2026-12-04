-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('USER', 'ADMIN');

-- CreateEnum
CREATE TYPE "PlanTier" AS ENUM ('FREE', 'PRO');

-- CreateEnum
CREATE TYPE "BiologicalSex" AS ENUM ('MALE', 'FEMALE', 'OTHER', 'PREFER_NOT_TO_SAY');

-- CreateEnum
CREATE TYPE "ActivityLevel" AS ENUM ('SEDENTARY', 'LIGHTLY_ACTIVE', 'MODERATELY_ACTIVE', 'VERY_ACTIVE', 'EXTRA_ACTIVE');

-- CreateEnum
CREATE TYPE "ExperienceLevel" AS ENUM ('BEGINNER', 'INTERMEDIATE', 'ADVANCED');

-- CreateEnum
CREATE TYPE "TrainingEnvironment" AS ENUM ('GYM', 'HOME', 'MIXED');

-- CreateEnum
CREATE TYPE "WeightUnit" AS ENUM ('KG', 'LB');

-- CreateEnum
CREATE TYPE "LengthUnit" AS ENUM ('CM', 'IN');

-- CreateEnum
CREATE TYPE "ThemePreference" AS ENUM ('DARK', 'LIGHT');

-- CreateEnum
CREATE TYPE "AiCoachTone" AS ENUM ('SUPPORTIVE', 'DIRECT', 'ANALYTICAL');

-- CreateEnum
CREATE TYPE "TransformationGoalType" AS ENUM ('MUSCLE_GAIN', 'FAT_LOSS', 'LEAN_GAIN', 'RECOMP', 'GENERAL_FITNESS', 'STRENGTH');

-- CreateEnum
CREATE TYPE "BodyFatEstimationMethod" AS ENUM ('NAVY_TAPE', 'BIA', 'CALIPER', 'USER_ENTERED');

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "deletedAt" TIMESTAMP(3),
ADD COLUMN     "planTier" "PlanTier" NOT NULL DEFAULT 'FREE',
ADD COLUMN     "role" "UserRole" NOT NULL DEFAULT 'USER';

-- CreateTable
CREATE TABLE "UserProfile" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "age" INTEGER,
    "sex" "BiologicalSex",
    "heightCm" DOUBLE PRECISION,
    "startingWeightKg" DOUBLE PRECISION,
    "currentWeightKg" DOUBLE PRECISION,
    "targetWeightKg" DOUBLE PRECISION,
    "activityLevel" "ActivityLevel",
    "experienceLevel" "ExperienceLevel",
    "trainingEnvironment" "TrainingEnvironment",
    "availableEquipment" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "dietaryPreferences" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "allergies" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "regionalCuisine" TEXT,
    "sleepTargetHours" DOUBLE PRECISION,
    "wakeTime" TEXT,
    "bedTime" TEXT,
    "weightUnit" "WeightUnit" NOT NULL DEFAULT 'KG',
    "lengthUnit" "LengthUnit" NOT NULL DEFAULT 'CM',
    "themePreference" "ThemePreference" NOT NULL DEFAULT 'DARK',
    "aiCoachTone" "AiCoachTone" NOT NULL DEFAULT 'SUPPORTIVE',
    "onboardingCompletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BodyMeasurement" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "measuredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "waistCm" DOUBLE PRECISION,
    "chestCm" DOUBLE PRECISION,
    "shouldersCm" DOUBLE PRECISION,
    "armsCm" DOUBLE PRECISION,
    "thighsCm" DOUBLE PRECISION,
    "hipsCm" DOUBLE PRECISION,
    "neckCm" DOUBLE PRECISION,
    "estimatedBodyFatPct" DOUBLE PRECISION,
    "estimationMethod" "BodyFatEstimationMethod",
    "uncertaintyPct" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BodyMeasurement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TransformationGoal" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "goalType" "TransformationGoalType" NOT NULL,
    "targetRateKgPerWeek" DOUBLE PRECISION NOT NULL,
    "bmrKcal" DOUBLE PRECISION NOT NULL,
    "tdeeKcal" DOUBLE PRECISION NOT NULL,
    "targetCalories" DOUBLE PRECISION NOT NULL,
    "targetProteinG" DOUBLE PRECISION NOT NULL,
    "targetCarbsG" DOUBLE PRECISION NOT NULL,
    "targetFatG" DOUBLE PRECISION NOT NULL,
    "targetFiberG" DOUBLE PRECISION NOT NULL,
    "targetWaterMl" DOUBLE PRECISION NOT NULL,
    "calculationMethod" TEXT NOT NULL DEFAULT 'MIFFLIN_ST_JEOR',
    "uncertaintyPct" DOUBLE PRECISION NOT NULL DEFAULT 10,
    "safetyFloorApplied" BOOLEAN NOT NULL DEFAULT false,
    "projectedMilestones" JSONB NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TransformationGoal_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "UserProfile_userId_key" ON "UserProfile"("userId");

-- CreateIndex
CREATE INDEX "BodyMeasurement_userId_measuredAt_idx" ON "BodyMeasurement"("userId", "measuredAt");

-- CreateIndex
CREATE INDEX "TransformationGoal_userId_isActive_idx" ON "TransformationGoal"("userId", "isActive");

-- AddForeignKey
ALTER TABLE "UserProfile" ADD CONSTRAINT "UserProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BodyMeasurement" ADD CONSTRAINT "BodyMeasurement_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransformationGoal" ADD CONSTRAINT "TransformationGoal_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
