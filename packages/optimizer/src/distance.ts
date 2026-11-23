import type { DrivingRules } from "@up-rent/shared";

export { distanceTenths } from "@up-rent/shared";

export function drivingMinutes(distance: number, rules: DrivingRules): number {
  return (distance * 6) / rules.averageSpeedKmh;
}

export function withinDrivingLimit(
  distance: number,
  rules: DrivingRules,
): boolean {
  return drivingMinutes(distance, rules) <= rules.maxDrivingMinutes + 1e-9;
}
