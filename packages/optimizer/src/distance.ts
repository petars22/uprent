import type { DrivingRules, Location } from "@up-rent/shared";

type Coordinates = Pick<Location, "xKm" | "yKm">;

export function distanceTenths(from: Coordinates, to: Coordinates): number {
  return Math.round(Math.hypot(to.xKm - from.xKm, to.yKm - from.yKm) * 10);
}

export function drivingMinutes(distance: number, rules: DrivingRules): number {
  return (distance * 6) / rules.averageSpeedKmh;
}

export function withinDrivingLimit(
  distance: number,
  rules: DrivingRules,
): boolean {
  return drivingMinutes(distance, rules) <= rules.maxDrivingMinutes + 1e-9;
}
