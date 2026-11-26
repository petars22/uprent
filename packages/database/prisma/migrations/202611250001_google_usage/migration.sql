CREATE TABLE "GoogleOptimizationUsage" (
    "month" TEXT PRIMARY KEY,
    "shipments" INTEGER NOT NULL CHECK ("shipments" BETWEEN 0 AND 900)
);
