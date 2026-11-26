CREATE TYPE "GoogleSolveOutcome" AS ENUM ('PENDING', 'COMPLETED', 'REJECTED', 'UNKNOWN');

CREATE TABLE "GoogleOptimizationRequest" (
  "id" UUID NOT NULL,
  "month" TEXT NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "shipmentCount" INTEGER NOT NULL,
  "vehicleCount" INTEGER NOT NULL,
  "estimatedUnits" INTEGER NOT NULL,
  "outcome" "GoogleSolveOutcome" NOT NULL DEFAULT 'PENDING',
  "runId" UUID,
  CONSTRAINT "GoogleOptimizationRequest_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "GoogleOptimizationRequest_runId_fkey" FOREIGN KEY ("runId")
    REFERENCES "OptimizationRun"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "GoogleOptimizationRequest_runId_key" ON "GoogleOptimizationRequest"("runId");
CREATE INDEX "GoogleOptimizationRequest_month_createdAt_idx" ON "GoogleOptimizationRequest"("month", "createdAt");
