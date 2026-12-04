-- CreateEnum
CREATE TYPE "TransformationStatus" AS ENUM ('ON_TRACK', 'PLATEAU', 'TOO_FAST_LOSS', 'TOO_FAST_GAIN', 'INSUFFICIENT_DATA');

-- CreateEnum
CREATE TYPE "CoachMessageRole" AS ENUM ('USER', 'ASSISTANT');

-- CreateEnum
CREATE TYPE "GroceryCategory" AS ENUM ('PRODUCE', 'PROTEIN', 'DAIRY_ALT', 'GRAINS_PULSES', 'SPICES_OILS', 'OTHER');

-- AlterTable
ALTER TABLE "AiUsageLog" ADD COLUMN     "estimatedCostUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "modelName" TEXT;

-- CreateTable
CREATE TABLE "TransformationAssessment" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "evaluatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "windowDays" INTEGER NOT NULL DEFAULT 14,
    "status" "TransformationStatus" NOT NULL,
    "weighInCount" INTEGER NOT NULL DEFAULT 0,
    "observedRateKgPerWeek" DOUBLE PRECISION,
    "targetRateKgPerWeek" DOUBLE PRECISION NOT NULL,
    "calorieAdherencePct" DOUBLE PRECISION,
    "workoutCompletionPct" DOUBLE PRECISION,
    "avgReadinessScore" DOUBLE PRECISION,
    "currentTargetCalories" DOUBLE PRECISION NOT NULL,
    "recommendedCalorieDelta" INTEGER NOT NULL DEFAULT 0,
    "proposedTargetCalories" DOUBLE PRECISION NOT NULL,
    "proposedProteinG" DOUBLE PRECISION NOT NULL,
    "proposedCarbsG" DOUBLE PRECISION NOT NULL,
    "proposedFatG" DOUBLE PRECISION NOT NULL,
    "safetyFloorApplied" BOOLEAN NOT NULL DEFAULT false,
    "safetyFloorKcal" INTEGER NOT NULL DEFAULT 1200,
    "rationale" TEXT NOT NULL,
    "aiSummary" TEXT,
    "factsUsed" JSONB NOT NULL,
    "estimates" JSONB NOT NULL,
    "dismissedAt" TIMESTAMP(3),
    "appliedAt" TIMESTAMP(3),
    "appliedGoalId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TransformationAssessment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MealPlan" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "targetCalories" DOUBLE PRECISION NOT NULL,
    "targetProteinG" DOUBLE PRECISION NOT NULL,
    "targetCarbsG" DOUBLE PRECISION NOT NULL,
    "targetFatG" DOUBLE PRECISION NOT NULL,
    "cuisinePreference" TEXT,
    "maxCookingMinutes" INTEGER NOT NULL DEFAULT 30,
    "dailyBudget" DOUBLE PRECISION,
    "currency" TEXT,
    "dietaryRestrictions" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "allergiesExcluded" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "generatedByAi" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MealPlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MealPlanDay" (
    "id" UUID NOT NULL,
    "planId" UUID NOT NULL,
    "dayNumber" INTEGER NOT NULL,
    "date" DATE NOT NULL,
    "totalCalories" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalProteinG" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalCarbsG" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalFatG" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MealPlanDay_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MealPlanSlot" (
    "id" UUID NOT NULL,
    "planDayId" UUID NOT NULL,
    "slotType" "MealType" NOT NULL,
    "title" TEXT NOT NULL,
    "cuisine" TEXT,
    "ingredients" JSONB NOT NULL,
    "servings" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "calories" DOUBLE PRECISION NOT NULL,
    "proteinG" DOUBLE PRECISION NOT NULL,
    "carbsG" DOUBLE PRECISION NOT NULL,
    "fatG" DOUBLE PRECISION NOT NULL,
    "prepMinutes" INTEGER,
    "estimatedCost" DOUBLE PRECISION,
    "allergens" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "dietaryTags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "instructions" TEXT,
    "isSubstituted" BOOLEAN NOT NULL DEFAULT false,
    "substitutionNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MealPlanSlot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GroceryListItem" (
    "id" UUID NOT NULL,
    "mealPlanId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "category" "GroceryCategory" NOT NULL DEFAULT 'OTHER',
    "quantity" DOUBLE PRECISION NOT NULL,
    "unit" TEXT NOT NULL,
    "isChecked" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GroceryListItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CoachThread" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "lastMessageAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "isArchived" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CoachThread_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CoachMessage" (
    "id" UUID NOT NULL,
    "threadId" UUID NOT NULL,
    "role" "CoachMessageRole" NOT NULL,
    "content" TEXT NOT NULL,
    "structuredMeta" JSONB,
    "contextSnapshot" JSONB,
    "promptTokens" INTEGER NOT NULL DEFAULT 0,
    "responseTokens" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CoachMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WeeklyReport" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "weekStartDate" DATE NOT NULL,
    "weekEndDate" DATE NOT NULL,
    "weightStartKg" DOUBLE PRECISION,
    "weightEndKg" DOUBLE PRECISION,
    "weightDeltaKg" DOUBLE PRECISION,
    "avgCalories" DOUBLE PRECISION,
    "avgProteinG" DOUBLE PRECISION,
    "calorieAdherencePct" DOUBLE PRECISION,
    "workoutsCompleted" INTEGER NOT NULL DEFAULT 0,
    "cardioMinutes" INTEGER NOT NULL DEFAULT 0,
    "avgSteps" INTEGER,
    "habitCompletionPct" DOUBLE PRECISION,
    "avgReadinessScore" DOUBLE PRECISION,
    "transformationStatus" "TransformationStatus",
    "hasSufficientData" BOOLEAN NOT NULL DEFAULT false,
    "executiveSummary" TEXT NOT NULL,
    "highlights" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "focusNextWeek" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "factsUsed" JSONB,
    "estimates" JSONB,
    "metricsSnapshot" JSONB NOT NULL,
    "generatedByAi" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WeeklyReport_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TransformationAssessment_userId_evaluatedAt_idx" ON "TransformationAssessment"("userId", "evaluatedAt");

-- CreateIndex
CREATE INDEX "TransformationAssessment_userId_appliedAt_idx" ON "TransformationAssessment"("userId", "appliedAt");

-- CreateIndex
CREATE INDEX "MealPlan_userId_isActive_idx" ON "MealPlan"("userId", "isActive");

-- CreateIndex
CREATE INDEX "MealPlan_userId_createdAt_idx" ON "MealPlan"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "MealPlanDay_planId_date_idx" ON "MealPlanDay"("planId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "MealPlanDay_planId_dayNumber_key" ON "MealPlanDay"("planId", "dayNumber");

-- CreateIndex
CREATE INDEX "MealPlanSlot_planDayId_slotType_idx" ON "MealPlanSlot"("planDayId", "slotType");

-- CreateIndex
CREATE INDEX "GroceryListItem_mealPlanId_category_idx" ON "GroceryListItem"("mealPlanId", "category");

-- CreateIndex
CREATE INDEX "GroceryListItem_mealPlanId_isChecked_idx" ON "GroceryListItem"("mealPlanId", "isChecked");

-- CreateIndex
CREATE INDEX "CoachThread_userId_lastMessageAt_idx" ON "CoachThread"("userId", "lastMessageAt");

-- CreateIndex
CREATE INDEX "CoachThread_userId_updatedAt_idx" ON "CoachThread"("userId", "updatedAt");

-- CreateIndex
CREATE INDEX "CoachMessage_threadId_createdAt_idx" ON "CoachMessage"("threadId", "createdAt");

-- CreateIndex
CREATE INDEX "WeeklyReport_userId_weekStartDate_idx" ON "WeeklyReport"("userId", "weekStartDate");

-- CreateIndex
CREATE UNIQUE INDEX "WeeklyReport_userId_weekStartDate_key" ON "WeeklyReport"("userId", "weekStartDate");

-- CreateIndex
CREATE INDEX "AiUsageLog_userId_createdAt_idx" ON "AiUsageLog"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "TransformationAssessment" ADD CONSTRAINT "TransformationAssessment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MealPlan" ADD CONSTRAINT "MealPlan_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MealPlanDay" ADD CONSTRAINT "MealPlanDay_planId_fkey" FOREIGN KEY ("planId") REFERENCES "MealPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MealPlanSlot" ADD CONSTRAINT "MealPlanSlot_planDayId_fkey" FOREIGN KEY ("planDayId") REFERENCES "MealPlanDay"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GroceryListItem" ADD CONSTRAINT "GroceryListItem_mealPlanId_fkey" FOREIGN KEY ("mealPlanId") REFERENCES "MealPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CoachThread" ADD CONSTRAINT "CoachThread_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CoachMessage" ADD CONSTRAINT "CoachMessage_threadId_fkey" FOREIGN KEY ("threadId") REFERENCES "CoachThread"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WeeklyReport" ADD CONSTRAINT "WeeklyReport_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

