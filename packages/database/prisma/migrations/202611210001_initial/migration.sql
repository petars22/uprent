-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "RunStatus" AS ENUM ('COMPLETE', 'PARTIAL');

-- CreateEnum
CREATE TYPE "ActionType" AS ENUM ('PICKUP', 'DELIVERY');

-- CreateEnum
CREATE TYPE "UnassignedReason" AS ENUM ('VEHICLE_CAPACITY', 'DRIVING_LIMIT', 'NO_FEASIBLE_INSERTION');

-- CreateTable
CREATE TABLE "Vehicle" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "maxPayloadKg" INTEGER NOT NULL,
    "maxMachineCount" INTEGER NOT NULL,

    CONSTRAINT "Vehicle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Machine" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "weightKg" INTEGER NOT NULL,

    CONSTRAINT "Machine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Location" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "xKm" DOUBLE PRECISION NOT NULL,
    "yKm" DOUBLE PRECISION NOT NULL,
    "isBase" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "Location_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TransportOrder" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "machineId" UUID NOT NULL,
    "pickupLocationId" UUID NOT NULL,
    "deliveryLocationId" UUID NOT NULL,

    CONSTRAINT "TransportOrder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OptimizationRun" (
    "id" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "algorithm" TEXT NOT NULL,
    "status" "RunStatus" NOT NULL,
    "totalDistanceTenths" INTEGER NOT NULL,
    "completedOrderCount" INTEGER NOT NULL,
    "inputOrderCount" INTEGER NOT NULL,
    "inputSnapshot" JSONB NOT NULL,
    "settings" JSONB NOT NULL,
    "diagnostics" JSONB NOT NULL,

    CONSTRAINT "OptimizationRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlannedRoute" (
    "id" UUID NOT NULL,
    "optimizationRunId" UUID NOT NULL,
    "vehicleId" UUID NOT NULL,
    "totalDistanceTenths" INTEGER NOT NULL,
    "drivingMinutes" DOUBLE PRECISION NOT NULL,
    "serviceMinutes" DOUBLE PRECISION NOT NULL,
    "completedOrderCount" INTEGER NOT NULL,

    CONSTRAINT "PlannedRoute_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RouteStop" (
    "id" UUID NOT NULL,
    "plannedRouteId" UUID NOT NULL,
    "sequence" INTEGER NOT NULL,
    "locationId" UUID NOT NULL,
    "distanceFromPreviousTenths" INTEGER NOT NULL,
    "cumulativeDistanceTenths" INTEGER NOT NULL,
    "arrivalMinutes" DOUBLE PRECISION NOT NULL,
    "departureMinutes" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "RouteStop_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RouteStopAction" (
    "id" UUID NOT NULL,
    "routeStopId" UUID NOT NULL,
    "sequence" INTEGER NOT NULL,
    "transportOrderId" UUID NOT NULL,
    "actionType" "ActionType" NOT NULL,
    "loadKgAfter" INTEGER NOT NULL,
    "machineCountAfter" INTEGER NOT NULL,

    CONSTRAINT "RouteStopAction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UnassignedOrder" (
    "optimizationRunId" UUID NOT NULL,
    "transportOrderId" UUID NOT NULL,
    "reasonCode" "UnassignedReason" NOT NULL,
    "explanation" TEXT NOT NULL,

    CONSTRAINT "UnassignedOrder_pkey" PRIMARY KEY ("optimizationRunId","transportOrderId")
);

-- CreateIndex
CREATE UNIQUE INDEX "Vehicle_code_key" ON "Vehicle"("code");

-- CreateIndex
CREATE UNIQUE INDEX "Machine_code_key" ON "Machine"("code");

-- CreateIndex
CREATE UNIQUE INDEX "Location_code_key" ON "Location"("code");

-- CreateIndex
CREATE UNIQUE INDEX "TransportOrder_code_key" ON "TransportOrder"("code");

-- CreateIndex
CREATE INDEX "TransportOrder_machineId_idx" ON "TransportOrder"("machineId");

-- CreateIndex
CREATE INDEX "TransportOrder_pickupLocationId_idx" ON "TransportOrder"("pickupLocationId");

-- CreateIndex
CREATE INDEX "TransportOrder_deliveryLocationId_idx" ON "TransportOrder"("deliveryLocationId");

-- CreateIndex
CREATE INDEX "OptimizationRun_createdAt_id_idx" ON "OptimizationRun"("createdAt", "id");

-- CreateIndex
CREATE INDEX "PlannedRoute_vehicleId_idx" ON "PlannedRoute"("vehicleId");

-- CreateIndex
CREATE UNIQUE INDEX "PlannedRoute_optimizationRunId_vehicleId_key" ON "PlannedRoute"("optimizationRunId", "vehicleId");

-- CreateIndex
CREATE INDEX "RouteStop_locationId_idx" ON "RouteStop"("locationId");

-- CreateIndex
CREATE UNIQUE INDEX "RouteStop_plannedRouteId_sequence_key" ON "RouteStop"("plannedRouteId", "sequence");

-- CreateIndex
CREATE INDEX "RouteStopAction_transportOrderId_idx" ON "RouteStopAction"("transportOrderId");

-- CreateIndex
CREATE UNIQUE INDEX "RouteStopAction_routeStopId_sequence_key" ON "RouteStopAction"("routeStopId", "sequence");

-- CreateIndex
CREATE INDEX "UnassignedOrder_transportOrderId_idx" ON "UnassignedOrder"("transportOrderId");

-- AddForeignKey
ALTER TABLE "TransportOrder" ADD CONSTRAINT "TransportOrder_machineId_fkey" FOREIGN KEY ("machineId") REFERENCES "Machine"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransportOrder" ADD CONSTRAINT "TransportOrder_pickupLocationId_fkey" FOREIGN KEY ("pickupLocationId") REFERENCES "Location"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransportOrder" ADD CONSTRAINT "TransportOrder_deliveryLocationId_fkey" FOREIGN KEY ("deliveryLocationId") REFERENCES "Location"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlannedRoute" ADD CONSTRAINT "PlannedRoute_optimizationRunId_fkey" FOREIGN KEY ("optimizationRunId") REFERENCES "OptimizationRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlannedRoute" ADD CONSTRAINT "PlannedRoute_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "Vehicle"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RouteStop" ADD CONSTRAINT "RouteStop_plannedRouteId_fkey" FOREIGN KEY ("plannedRouteId") REFERENCES "PlannedRoute"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RouteStop" ADD CONSTRAINT "RouteStop_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "Location"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RouteStopAction" ADD CONSTRAINT "RouteStopAction_routeStopId_fkey" FOREIGN KEY ("routeStopId") REFERENCES "RouteStop"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RouteStopAction" ADD CONSTRAINT "RouteStopAction_transportOrderId_fkey" FOREIGN KEY ("transportOrderId") REFERENCES "TransportOrder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UnassignedOrder" ADD CONSTRAINT "UnassignedOrder_optimizationRunId_fkey" FOREIGN KEY ("optimizationRunId") REFERENCES "OptimizationRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UnassignedOrder" ADD CONSTRAINT "UnassignedOrder_transportOrderId_fkey" FOREIGN KEY ("transportOrderId") REFERENCES "TransportOrder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
-- Business invariants for catalog data and individual stored measurements.
ALTER TABLE "Vehicle" ADD CHECK ("maxPayloadKg" > 0 AND "maxMachineCount" > 0);
ALTER TABLE "Machine" ADD CHECK ("weightKg" > 0);
CREATE UNIQUE INDEX "Location_single_base" ON "Location" ("isBase") WHERE "isBase";
ALTER TABLE "OptimizationRun" ADD CHECK ("totalDistanceTenths" >= 0 AND "completedOrderCount" BETWEEN 0 AND "inputOrderCount");
ALTER TABLE "PlannedRoute" ADD CHECK ("totalDistanceTenths" >= 0 AND "drivingMinutes" >= 0 AND "serviceMinutes" >= 0 AND "completedOrderCount" >= 0);
ALTER TABLE "RouteStop" ADD CHECK ("sequence" >= 1 AND "distanceFromPreviousTenths" >= 0 AND "cumulativeDistanceTenths" >= 0 AND "arrivalMinutes" >= 0 AND "departureMinutes" >= "arrivalMinutes");
ALTER TABLE "RouteStopAction" ADD CHECK ("sequence" >= 1 AND "loadKgAfter" >= 0 AND "machineCountAfter" >= 0);
