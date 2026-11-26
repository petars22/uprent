CREATE TABLE "VehiclePhoto" (
  "vehicleId" UUID NOT NULL,
  "bytes" BYTEA NOT NULL,
  "mimeType" TEXT NOT NULL,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "VehiclePhoto_pkey" PRIMARY KEY ("vehicleId"),
  CONSTRAINT "VehiclePhoto_vehicleId_fkey" FOREIGN KEY ("vehicleId")
    REFERENCES "Vehicle"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
