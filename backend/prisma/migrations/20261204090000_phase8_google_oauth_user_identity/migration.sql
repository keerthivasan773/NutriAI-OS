-- Phase 8: Additive Google OAuth identity support on User
CREATE TYPE "AuthProvider" AS ENUM ('LOCAL', 'GOOGLE');

ALTER TABLE "User"
  ALTER COLUMN "passwordHash" DROP NOT NULL,
  ADD COLUMN "googleId" TEXT,
  ADD COLUMN "authProvider" "AuthProvider" NOT NULL DEFAULT 'LOCAL';

CREATE UNIQUE INDEX "User_googleId_key" ON "User"("googleId");
