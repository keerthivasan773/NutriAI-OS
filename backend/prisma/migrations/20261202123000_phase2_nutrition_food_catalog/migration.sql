-- CreateEnum
CREATE TYPE "FoodCuisine" AS ENUM ('SOUTH_INDIAN', 'NORTH_INDIAN', 'PAN_INDIAN', 'GLOBAL');

-- CreateEnum
CREATE TYPE "DietaryTag" AS ENUM ('VEGETARIAN', 'VEGAN', 'EGGETARIAN', 'NON_VEG', 'GLUTEN_FREE', 'DAIRY_FREE', 'HIGH_PROTEIN');

-- CreateEnum
CREATE TYPE "MealType" AS ENUM ('BREAKFAST', 'LUNCH', 'EVENING_SNACK', 'DINNER', 'PRE_WORKOUT', 'POST_WORKOUT');

-- AlterTable: DailyNutrition (nullable fiber preserved as unmeasured by default)
ALTER TABLE "DailyNutrition" ADD COLUMN "fiber" DOUBLE PRECISION;

-- AlterTable: Food (additive nullable micronutrient + catalogItemId columns)
ALTER TABLE "Food"
  ADD COLUMN "catalogItemId" UUID,
  ADD COLUMN "fiber" DOUBLE PRECISION,
  ADD COLUMN "sodium" DOUBLE PRECISION,
  ADD COLUMN "sugar" DOUBLE PRECISION;

-- CreateTable: FoodCatalogItem
CREATE TABLE "FoodCatalogItem" (
    "id" UUID NOT NULL,
    "seedKey" TEXT,
    "createdByUserId" UUID,
    "name" TEXT NOT NULL,
    "aliases" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "cuisine" "FoodCuisine" NOT NULL DEFAULT 'PAN_INDIAN',
    "category" TEXT NOT NULL,
    "barcode" TEXT,
    "caloriesPer100g" DOUBLE PRECISION NOT NULL,
    "proteinPer100g" DOUBLE PRECISION NOT NULL,
    "carbsPer100g" DOUBLE PRECISION NOT NULL,
    "fatPer100g" DOUBLE PRECISION NOT NULL,
    "fiberPer100g" DOUBLE PRECISION,
    "sugarPer100g" DOUBLE PRECISION,
    "sodiumMgPer100g" DOUBLE PRECISION,
    "allergens" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "dietaryTags" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "commonServings" JSONB NOT NULL,
    "isVerified" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FoodCatalogItem_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "FoodCatalogItem_caloriesPer100g_check" CHECK ("caloriesPer100g" >= 0),
    CONSTRAINT "FoodCatalogItem_proteinPer100g_check" CHECK ("proteinPer100g" >= 0),
    CONSTRAINT "FoodCatalogItem_carbsPer100g_check" CHECK ("carbsPer100g" >= 0),
    CONSTRAINT "FoodCatalogItem_fatPer100g_check" CHECK ("fatPer100g" >= 0)
);

-- CreateTable: UserFoodPreference
CREATE TABLE "UserFoodPreference" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "foodItemId" UUID NOT NULL,
    "isFavorite" BOOLEAN NOT NULL DEFAULT false,
    "useCount" INTEGER NOT NULL DEFAULT 0,
    "lastUsedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserFoodPreference_pkey" PRIMARY KEY ("id")
);

-- CreateTable: CustomRecipe
CREATE TABLE "CustomRecipe" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "servings" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "instructions" TEXT,
    "ingredients" JSONB NOT NULL,
    "caloriesPerServing" DOUBLE PRECISION NOT NULL,
    "proteinPerServing" DOUBLE PRECISION NOT NULL,
    "carbsPerServing" DOUBLE PRECISION NOT NULL,
    "fatPerServing" DOUBLE PRECISION NOT NULL,
    "fiberPerServing" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CustomRecipe_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "CustomRecipe_servings_check" CHECK ("servings" > 0),
    CONSTRAINT "CustomRecipe_caloriesPerServing_check" CHECK ("caloriesPerServing" >= 0),
    CONSTRAINT "CustomRecipe_proteinPerServing_check" CHECK ("proteinPerServing" >= 0),
    CONSTRAINT "CustomRecipe_carbsPerServing_check" CHECK ("carbsPerServing" >= 0),
    CONSTRAINT "CustomRecipe_fatPerServing_check" CHECK ("fatPerServing" >= 0)
);

-- CreateIndex
CREATE INDEX "Meal_userId_timestamp_idx" ON "Meal"("userId", "timestamp");

-- CreateIndex
CREATE INDEX "Food_mealId_idx" ON "Food"("mealId");

-- CreateIndex
CREATE INDEX "Food_catalogItemId_idx" ON "Food"("catalogItemId");

-- CreateIndex
CREATE INDEX "WaterLog_userId_timestamp_idx" ON "WaterLog"("userId", "timestamp");

-- CreateIndex
CREATE UNIQUE INDEX "FoodCatalogItem_seedKey_key" ON "FoodCatalogItem"("seedKey");

-- CreateIndex
CREATE UNIQUE INDEX "FoodCatalogItem_barcode_key" ON "FoodCatalogItem"("barcode");

-- CreateIndex
CREATE INDEX "FoodCatalogItem_cuisine_isVerified_idx" ON "FoodCatalogItem"("cuisine", "isVerified");

-- CreateIndex
CREATE INDEX "FoodCatalogItem_createdByUserId_idx" ON "FoodCatalogItem"("createdByUserId");

-- CreateIndex
CREATE INDEX "FoodCatalogItem_name_idx" ON "FoodCatalogItem"("name");

-- CreateIndex
CREATE INDEX "FoodCatalogItem_createdByUserId_name_idx" ON "FoodCatalogItem"("createdByUserId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "UserFoodPreference_userId_foodItemId_key" ON "UserFoodPreference"("userId", "foodItemId");

-- CreateIndex
CREATE INDEX "UserFoodPreference_userId_isFavorite_idx" ON "UserFoodPreference"("userId", "isFavorite");

-- CreateIndex
CREATE INDEX "UserFoodPreference_userId_lastUsedAt_idx" ON "UserFoodPreference"("userId", "lastUsedAt");

-- CreateIndex
CREATE INDEX "UserFoodPreference_foodItemId_idx" ON "UserFoodPreference"("foodItemId");

-- CreateIndex
CREATE INDEX "CustomRecipe_userId_updatedAt_idx" ON "CustomRecipe"("userId", "updatedAt");

-- AddForeignKey
ALTER TABLE "Food" ADD CONSTRAINT "Food_catalogItemId_fkey" FOREIGN KEY ("catalogItemId") REFERENCES "FoodCatalogItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FoodCatalogItem" ADD CONSTRAINT "FoodCatalogItem_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserFoodPreference" ADD CONSTRAINT "UserFoodPreference_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserFoodPreference" ADD CONSTRAINT "UserFoodPreference_foodItemId_fkey" FOREIGN KEY ("foodItemId") REFERENCES "FoodCatalogItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomRecipe" ADD CONSTRAINT "CustomRecipe_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
