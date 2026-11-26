ALTER TABLE "Vehicle"
  ADD COLUMN "widthM" DOUBLE PRECISION,
  ADD COLUMN "lengthM" DOUBLE PRECISION,
  ADD COLUMN "loadedWeightKg" INTEGER,
  ADD COLUMN "platformLengthM" DOUBLE PRECISION,
  ADD COLUMN "platformWidthM" DOUBLE PRECISION,
  ADD COLUMN "equipment" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "availableFrom" TEXT,
  ADD COLUMN "availableUntil" TEXT,
  ADD COLUMN "breakAfterDrivingMinutes" INTEGER,
  ADD COLUMN "breakMinutes" INTEGER,
  ADD COLUMN "costPerKm" DOUBLE PRECISION,
  ADD COLUMN "costPerHour" DOUBLE PRECISION,
  ADD COLUMN "driverId" UUID;

CREATE TABLE "Driver" (
  "id" UUID NOT NULL,
  "code" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "shiftStart" TEXT NOT NULL,
  "shiftEnd" TEXT NOT NULL,
  "drivingDate" TEXT NOT NULL,
  "drivingMinutes" INTEGER NOT NULL,
  CONSTRAINT "Driver_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Driver_code_key" ON "Driver"("code");
CREATE UNIQUE INDEX "Vehicle_driverId_key" ON "Vehicle"("driverId");
ALTER TABLE "Vehicle" ADD CONSTRAINT "Vehicle_driverId_fkey"
  FOREIGN KEY ("driverId") REFERENCES "Driver"("id") ON DELETE SET NULL ON UPDATE CASCADE;
