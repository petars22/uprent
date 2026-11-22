import type { PlannedRoute, RouteStop, Vehicle } from "@up-rent/shared";
import { drivingMinutes, withinDrivingLimit } from "./distance.js";
import type { SearchContext } from "./input.js";

export interface SearchRoute {
  actions: number[];
  distance: number;
}

// A positive token is a pickup and the negative token is its delivery.
// Its absolute value is the one-based order index.
export function simulateRoute(
  context: SearchContext,
  vehicle: Vehicle,
  actions: readonly number[],
): number | null {
  const onboard = new Set<number>();
  const picked = new Set<number>();
  let weight = 0;
  let distance = 0;
  let previous = context.base;

  for (const token of actions) {
    const orderIndex = Math.abs(token);
    const order = context.orders[orderIndex - 1];
    if (!order) return null;
    const location = token > 0 ? order.pickup : order.delivery;
    distance += context.distances[previous][location];
    if (!withinDrivingLimit(distance, context.rules)) return null;
    previous = location;
    if (token > 0) {
      if (picked.has(orderIndex)) return null;
      picked.add(orderIndex);
      onboard.add(orderIndex);
      weight += order.weight;
    } else {
      if (!onboard.delete(orderIndex)) return null;
      weight -= order.weight;
    }
    if (
      weight < 0 ||
      weight > vehicle.maxPayloadKg ||
      onboard.size > vehicle.maxMachineCount
    ) {
      return null;
    }
  }
  distance += context.distances[previous][context.base];
  return onboard.size === 0 && withinDrivingLimit(distance, context.rules)
    ? distance
    : null;
}

export function describeRoute(
  context: SearchContext,
  vehicle: Vehicle,
  route: SearchRoute,
): PlannedRoute {
  const stops: RouteStop[] = [];
  let previous = context.base;
  let distance = 0;
  let service = 0;
  let weight = 0;
  let count = 0;
  let completed = 0;

  function visit(location: number) {
    const leg = context.distances[previous][location];
    distance += leg;
    const arrivalMinutes = drivingMinutes(distance, context.rules) + service;
    const stop: RouteStop = {
      sequence: stops.length + 1,
      locationCode: context.locations[location],
      distanceFromPreviousKm: leg / 10,
      cumulativeDistanceKm: distance / 10,
      arrivalMinutes,
      departureMinutes: arrivalMinutes,
      actions: [],
    };
    stops.push(stop);
    previous = location;
    return stop;
  }

  let stop = visit(context.base);
  for (const token of route.actions) {
    const order = context.orders[Math.abs(token) - 1];
    const pickup = token > 0;
    const location = pickup ? order.pickup : order.delivery;
    if (location !== previous) stop = visit(location);
    weight += pickup ? order.weight : -order.weight;
    count += pickup ? 1 : -1;
    service += pickup
      ? context.rules.pickupMinutes
      : context.rules.deliveryMinutes;
    completed += Number(!pickup);
    stop.actions.push({
      sequence: stop.actions.length + 1,
      orderCode: order.code,
      actionType: pickup ? "PICKUP" : "DELIVERY",
      loadKgAfter: weight,
      machineCountAfter: count,
    });
    stop.departureMinutes = drivingMinutes(distance, context.rules) + service;
  }
  if (previous !== context.base) visit(context.base);

  const driving = drivingMinutes(distance, context.rules);
  return {
    vehicleCode: vehicle.code,
    totalDistanceKm: distance / 10,
    drivingMinutes: driving,
    serviceMinutes: service,
    elapsedMinutes: driving + service,
    completedOrderCount: completed,
    stops,
  };
}
