ALTER TABLE "Driver" ADD COLUMN "vehicleId" UUID;

UPDATE "Driver"
SET "vehicleId" = "Vehicle"."id"
FROM "Vehicle"
WHERE "Vehicle"."driverId" = "Driver"."id";

ALTER TABLE "Driver" ADD CONSTRAINT "Driver_vehicleId_fkey"
  FOREIGN KEY ("vehicleId") REFERENCES "Vehicle"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "Driver_vehicleId_idx" ON "Driver"("vehicleId");

ALTER TABLE "Vehicle" DROP CONSTRAINT "Vehicle_driverId_fkey";
ALTER TABLE "Vehicle" DROP COLUMN "driverId";
