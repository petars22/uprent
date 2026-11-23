-- Saved plans resolve historical vehicle IDs against their stored catalog snapshot.
ALTER TABLE "PlannedRoute" DROP CONSTRAINT "PlannedRoute_vehicleId_fkey";
