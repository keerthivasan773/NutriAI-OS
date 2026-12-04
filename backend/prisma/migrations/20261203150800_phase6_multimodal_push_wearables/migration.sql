-- CreateEnum
CREATE TYPE "WearableProvider" AS ENUM ('APPLE_HEALTH', 'HEALTH_CONNECT', 'GARMIN', 'FITBIT', 'STRAVA');

-- CreateEnum
CREATE TYPE "WearableConnectionStatus" AS ENUM ('CONNECTED', 'PAUSED', 'DISCONNECTED');

-- CreateEnum
CREATE TYPE "NotificationChannel" AS ENUM ('WEB_PUSH', 'IN_APP');

-- AlterTable
ALTER TABLE "FoodCatalogItem" ADD COLUMN     "barcodeSource" TEXT,
ADD COLUMN     "brandName" TEXT;

-- CreateTable
CREATE TABLE "NotificationPreference" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "channel" "NotificationChannel" NOT NULL DEFAULT 'WEB_PUSH',
    "mealReminders" BOOLEAN NOT NULL DEFAULT true,
    "breakfastTime" TEXT NOT NULL DEFAULT '08:30',
    "lunchTime" TEXT NOT NULL DEFAULT '13:00',
    "dinnerTime" TEXT NOT NULL DEFAULT '20:00',
    "hydrationReminders" BOOLEAN NOT NULL DEFAULT true,
    "workoutReminders" BOOLEAN NOT NULL DEFAULT true,
    "workoutReminderTime" TEXT NOT NULL DEFAULT '18:00',
    "weeklyReportAlert" BOOLEAN NOT NULL DEFAULT true,
    "quietHoursEnabled" BOOLEAN NOT NULL DEFAULT false,
    "quietHoursStart" TEXT NOT NULL DEFAULT '22:30',
    "quietHoursEnd" TEXT NOT NULL DEFAULT '07:00',
    "timezone" TEXT NOT NULL DEFAULT 'UTC',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NotificationPreference_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PushSubscription" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "endpoint" TEXT NOT NULL,
    "endpointHash" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "userAgent" TEXT,
    "deviceLabel" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "lastSentAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PushSubscription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WearableConnection" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "provider" "WearableProvider" NOT NULL,
    "status" "WearableConnectionStatus" NOT NULL DEFAULT 'CONNECTED',
    "deviceLabel" TEXT,
    "scopes" TEXT[] DEFAULT ARRAY['STEPS', 'CARDIO', 'WEIGHT']::TEXT[],
    "accessTokenEnc" TEXT,
    "lastSyncedAt" TIMESTAMP(3),
    "lastSyncStatus" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WearableConnection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WearableSyncLog" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "connectionId" UUID,
    "provider" "WearableProvider" NOT NULL,
    "importFormat" TEXT NOT NULL DEFAULT 'JSON',
    "recordsReceived" INTEGER NOT NULL DEFAULT 0,
    "importedCount" INTEGER NOT NULL DEFAULT 0,
    "dedupedCount" INTEGER NOT NULL DEFAULT 0,
    "overlappedCount" INTEGER NOT NULL DEFAULT 0,
    "failedCount" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL,
    "summary" JSONB,
    "errorMessage" TEXT,
    "syncedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WearableSyncLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "NotificationPreference_userId_key" ON "NotificationPreference"("userId");

-- CreateIndex
CREATE INDEX "PushSubscription_userId_isActive_idx" ON "PushSubscription"("userId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "PushSubscription_userId_endpointHash_key" ON "PushSubscription"("userId", "endpointHash");

-- CreateIndex
CREATE INDEX "WearableConnection_userId_status_idx" ON "WearableConnection"("userId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "WearableConnection_userId_provider_key" ON "WearableConnection"("userId", "provider");

-- CreateIndex
CREATE INDEX "WearableSyncLog_userId_syncedAt_idx" ON "WearableSyncLog"("userId", "syncedAt");

-- CreateIndex
CREATE INDEX "WearableSyncLog_connectionId_syncedAt_idx" ON "WearableSyncLog"("connectionId", "syncedAt");

-- CreateIndex
CREATE INDEX "FoodCatalogItem_barcode_idx" ON "FoodCatalogItem"("barcode");

-- AddForeignKey
ALTER TABLE "NotificationPreference" ADD CONSTRAINT "NotificationPreference_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PushSubscription" ADD CONSTRAINT "PushSubscription_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WearableConnection" ADD CONSTRAINT "WearableConnection_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WearableSyncLog" ADD CONSTRAINT "WearableSyncLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WearableSyncLog" ADD CONSTRAINT "WearableSyncLog_connectionId_fkey" FOREIGN KEY ("connectionId") REFERENCES "WearableConnection"("id") ON DELETE SET NULL ON UPDATE CASCADE;
