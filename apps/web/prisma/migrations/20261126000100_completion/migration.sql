BEGIN;
ALTER TABLE "User" ADD COLUMN "sessionVersion" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "ApiToken" ADD COLUMN "sessionVersion" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "FoodLog" ADD COLUMN "dayKey" VARCHAR(10), ADD COLUMN "deletedAt" TIMESTAMP(3), ADD COLUMN "aiItemId" TEXT;
ALTER TABLE "MenuEntry" ADD COLUMN "dayKey" VARCHAR(10);
ALTER TABLE "WorkoutLog" ADD COLUMN "dayKey" VARCHAR(10);
ALTER TABLE "AiEstimate" ADD COLUMN "confirmedAt" TIMESTAMP(3), ADD COLUMN "confirmedCount" INTEGER;
ALTER TABLE "AiEstimateItem" ADD COLUMN "per100g" JSONB, ADD COLUMN "manualPer100g" JSONB, ADD COLUMN "source" TEXT;
-- Old confirmations did not retain the selected subset. Prevent replay without inventing its size.
UPDATE "AiEstimate" e SET "confirmedAt" = e."createdAt"
WHERE EXISTS (SELECT 1 FROM "AiEstimateItem" i WHERE i."estimateId" = e.id AND i.status = 'confirmed');
CREATE INDEX "FoodLog_userId_dayKey_idx" ON "FoodLog"("userId","dayKey");
CREATE INDEX "MenuEntry_userId_dayKey_idx" ON "MenuEntry"("userId","dayKey");
CREATE INDEX "WorkoutLog_userId_dayKey_idx" ON "WorkoutLog"("userId","dayKey");
CREATE UNIQUE INDEX "FoodLog_aiItemId_key" ON "FoodLog"("aiItemId");
ALTER TABLE "FoodLog" ADD CONSTRAINT "FoodLog_aiItemId_fkey" FOREIGN KEY ("aiItemId") REFERENCES "AiEstimateItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE TABLE "AiDailyUsage" ("day" VARCHAR(10) NOT NULL, "scope" TEXT NOT NULL, "calls" INT NOT NULL, PRIMARY KEY("day","scope"));
CREATE TABLE "AiProviderLease" ("id" TEXT PRIMARY KEY, "expiresAt" TIMESTAMP(3) NOT NULL);
CREATE INDEX "AiProviderLease_expiresAt_idx" ON "AiProviderLease"("expiresAt");
COMMIT;
