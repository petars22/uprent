import { type PlannedRoute } from "@up-rent/shared";

export interface Point {
  x: number;
  y: number;
}
interface Leg {
  start: Point;
  end: Point;
  from: string;
  to: string;
  vehicle: string;
  routeIndex: number;
  sequence: number;
  distance: number;
}

export const width = 624;
export const height = 326;

export function gridSteps(min: number, max: number, step: number) {
  const first = Math.ceil(min / step);
  return Array.from(
    { length: Math.max(0, Math.floor(max / step) - first + 1) },
    (_, i) => (first + i) * step,
  );
}

export function groupRouteLegs(
  routes: PlannedRoute[],
  points: ReadonlyMap<string, Point>,
) {
  const groups = new Map<string, Leg[]>();
  for (const [routeIndex, route] of routes.entries()) {
    for (const [index, stop] of route.stops.entries()) {
      const from = route.stops[index - 1]?.locationCode;
      const to = stop.locationCode;
      if (from === undefined || from === to) continue;
      const start = points.get(from);
      const end = points.get(to);
      if (!start || !end || (start.x === end.x && start.y === end.y)) continue;
      const key = JSON.stringify([from, to].sort());
      const leg = {
        start,
        end,
        from,
        to,
        vehicle: route.vehicleCode,
        routeIndex,
        sequence: stop.sequence,
        distance: stop.distanceFromPreviousKm,
      };
      const existing = groups.get(key);
      if (existing) existing.push(leg);
      else groups.set(key, [leg]);
    }
  }
  return groups;
}
