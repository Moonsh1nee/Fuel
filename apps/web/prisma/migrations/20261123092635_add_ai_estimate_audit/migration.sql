-- CreateTable
CREATE TABLE "AiEstimate" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AiEstimate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AiEstimateItem" (
    "id" TEXT NOT NULL,
    "estimateId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "estimatedWeightGrams" DOUBLE PRECISION NOT NULL,
    "confidence" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "resolvedCustomFoodId" TEXT,
    "resolvedBarcode" TEXT,
    "resolvedCalories" DOUBLE PRECISION,
    "resolvedProtein" DOUBLE PRECISION,
    "resolvedCarbs" DOUBLE PRECISION,
    "resolvedFat" DOUBLE PRECISION,
    "resolvedAlcohol" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AiEstimateItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AiEstimate_userId_createdAt_idx" ON "AiEstimate"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "AiEstimateItem_estimateId_idx" ON "AiEstimateItem"("estimateId");

-- AddForeignKey
ALTER TABLE "AiEstimate" ADD CONSTRAINT "AiEstimate_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AiEstimateItem" ADD CONSTRAINT "AiEstimateItem_estimateId_fkey" FOREIGN KEY ("estimateId") REFERENCES "AiEstimate"("id") ON DELETE CASCADE ON UPDATE CASCADE;
