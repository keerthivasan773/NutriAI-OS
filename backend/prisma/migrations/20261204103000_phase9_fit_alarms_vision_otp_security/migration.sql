-- Phase 9 Strictly Additive Migration (idempotent & non-destructive)

DO $$ BEGIN
  CREATE TYPE "VerificationPurpose" AS ENUM (
    'EMAIL_REGISTER',
    'EMAIL_LOGIN',
    'GOOGLE_SIGNUP',
    'GOOGLE_SIGNIN'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "SleepAlarmTone" AS ENUM (
    'GENTLE_CHIME',
    'SOFT_BELL',
    'VIBRATE_ONLY'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

ALTER TYPE "WearableProvider" ADD VALUE IF NOT EXISTS 'GOOGLE_FIT';
ALTER TYPE "ActivitySource" ADD VALUE IF NOT EXISTS 'GOOGLE_FIT';

ALTER TABLE "User"
  ADD COLUMN IF NOT EXISTS "emailVerifiedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "failedLoginAttempts" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "lockedUntil" TIMESTAMP(3);

ALTER TABLE "RefreshToken"
  ADD COLUMN IF NOT EXISTS "ipHash" TEXT,
  ADD COLUMN IF NOT EXISTS "userAgentHash" TEXT;

ALTER TABLE "WearableConnection"
  ADD COLUMN IF NOT EXISTS "refreshTokenEnc" TEXT,
  ADD COLUMN IF NOT EXISTS "tokenExpiresAt" TIMESTAMP(3);

ALTER TABLE "NotificationPreference"
  ADD COLUMN IF NOT EXISTS "sleepReminderEnabled" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "sleepBedtime" TEXT NOT NULL DEFAULT '22:30',
  ADD COLUMN IF NOT EXISTS "wakeAlarmEnabled" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "wakeAlarmTime" TEXT NOT NULL DEFAULT '06:30',
  ADD COLUMN IF NOT EXISTS "sleepAlarmTone" "SleepAlarmTone" NOT NULL DEFAULT 'GENTLE_CHIME',
  ADD COLUMN IF NOT EXISTS "snoozeMinutes" INTEGER NOT NULL DEFAULT 10;

CREATE TABLE IF NOT EXISTS "AuthVerificationChallenge" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "purpose" "VerificationPurpose" NOT NULL,
  "email" TEXT NOT NULL,
  "otpHash" TEXT NOT NULL,
  "salt" TEXT NOT NULL,
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "maxAttempts" INTEGER NOT NULL DEFAULT 5,
  "resendCount" INTEGER NOT NULL DEFAULT 0,
  "lastSentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "consumedAt" TIMESTAMP(3),
  "deliveryChannel" TEXT NOT NULL DEFAULT 'EMAIL',
  "isNewUser" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AuthVerificationChallenge_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "AuthVerificationChallenge_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "AuthVerificationChallenge_userId_purpose_idx"
  ON "AuthVerificationChallenge"("userId", "purpose");

CREATE INDEX IF NOT EXISTS "AuthVerificationChallenge_expiresAt_idx"
  ON "AuthVerificationChallenge"("expiresAt");
