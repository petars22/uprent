CREATE TABLE "_DriverToVehicle" (
  "A" UUID NOT NULL,
  "B" UUID NOT NULL,
  CONSTRAINT "_DriverToVehicle_AB_pkey" PRIMARY KEY ("A", "B"),
  CONSTRAINT "_DriverToVehicle_A_fkey" FOREIGN KEY ("A")
    REFERENCES "Driver"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "_DriverToVehicle_B_fkey" FOREIGN KEY ("B")
    REFERENCES "Vehicle"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "_DriverToVehicle_B_index" ON "_DriverToVehicle"("B");

INSERT INTO "_DriverToVehicle" ("A", "B")
SELECT "id", "vehicleId"
FROM "Driver"
WHERE "vehicleId" IS NOT NULL;

ALTER TABLE "Driver" DROP CONSTRAINT "Driver_vehicleId_fkey";
ALTER TABLE "Driver" DROP COLUMN "vehicleId";
