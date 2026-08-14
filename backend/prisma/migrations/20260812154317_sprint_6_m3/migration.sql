/*
  Warnings:

  - Added the required column `servingSize` to the `Food` table without a default value. This is not possible if the table is not empty.
  - Added the required column `servingUnit` to the `Food` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "DailyNutrition" ALTER COLUMN "calories" SET DEFAULT 0,
ALTER COLUMN "calories" SET DATA TYPE DOUBLE PRECISION;

-- AlterTable
ALTER TABLE "Food" ADD COLUMN     "servingSize" DOUBLE PRECISION NOT NULL,
ADD COLUMN     "servingUnit" TEXT NOT NULL,
ALTER COLUMN "calories" SET DATA TYPE DOUBLE PRECISION;

-- CreateTable
CREATE TABLE "NutritionGoal" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "calories" DOUBLE PRECISION NOT NULL,
    "protein" DOUBLE PRECISION NOT NULL,
    "carbohydrates" DOUBLE PRECISION NOT NULL,
    "fat" DOUBLE PRECISION NOT NULL,
    "fiber" DOUBLE PRECISION NOT NULL,
    "sugar" DOUBLE PRECISION NOT NULL,
    "sodium" DOUBLE PRECISION NOT NULL,
    "water" DOUBLE PRECISION NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NutritionGoal_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "NutritionGoal_userId_key" ON "NutritionGoal"("userId");

-- AddForeignKey
ALTER TABLE "NutritionGoal" ADD CONSTRAINT "NutritionGoal_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
