-- Saved plans resolve these historical IDs against their stored catalog snapshot.
ALTER TABLE "RouteStop" DROP CONSTRAINT "RouteStop_locationId_fkey";
ALTER TABLE "RouteStopAction" DROP CONSTRAINT "RouteStopAction_transportOrderId_fkey";
ALTER TABLE "UnassignedOrder" DROP CONSTRAINT "UnassignedOrder_transportOrderId_fkey";
