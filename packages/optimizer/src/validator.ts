import type { OptimizationResult, PlanningInput } from "@up-rent/shared";
import {
  distanceTenths,
  drivingMinutes,
  withinDrivingLimit,
} from "./distance.js";
import { checkInput } from "./input.js";

interface ValidationIssue {
  code: string;
  message: string;
}

export interface ValidationResult {
  valid: boolean;
  issues: ValidationIssue[];
}

export function validateSolution(
  rawInput: PlanningInput,
  result: OptimizationResult,
): ValidationResult {
  const issues: ValidationIssue[] = [];
  function issue(code: string, message: string) {
    issues.push({ code, message });
  }
  function equals(actual: number, expected: number) {
    return Number.isFinite(actual) && Math.abs(actual - expected) <= 1e-8;
  }
  let input: PlanningInput;
  try {
    input = checkInput(rawInput);
  } catch {
    issue("INVALID_INPUT", "Ulazni podaci za planiranje nisu valjani.");
    return { valid: false, issues };
  }
  const locations = new Map(
    input.locations.map((location) => [location.code, location]),
  );
  const vehicles = new Map(
    input.vehicles.map((vehicle) => [vehicle.code, vehicle]),
  );
  const orders = new Map(input.orders.map((order) => [order.code, order]));
  const weights = new Map(
    input.machines.map((machine) => [machine.code, machine.weightKg]),
  );
  const base = input.locations.find((location) => location.isBase)!;
  const seenVehicles = new Set<string>();
  const picked = new Set<string>();
  const delivered = new Set<string>();
  let totalDistance = 0;

  for (const route of result.routes) {
    const vehicle = vehicles.get(route.vehicleCode);
    if (!vehicle || seenVehicles.has(route.vehicleCode)) {
      issue("VEHICLE", `Nepoznato ili ponovljeno vozilo ${route.vehicleCode}.`);
      continue;
    }
    seenVehicles.add(vehicle.code);
    const label = vehicle.name;
    if (
      route.stops[0]?.locationCode !== base.code ||
      route.stops.at(-1)?.locationCode !== base.code
    ) {
      issue("BASE", `${label} mora krenuti iz baze i vratiti se u nju.`);
    }

    const onboard = new Set<string>();
    let previous = base;
    let distance = 0;
    let service = 0;
    let weight = 0;
    let completed = 0;
    for (const [stopIndex, stop] of route.stops.entries()) {
      const location = locations.get(stop.locationCode);
      if (!location || stop.sequence !== stopIndex + 1) {
        issue(
          "STOP",
          `${label}: nepoznata lokacija ili neispravan redni broj stajanja.`,
        );
        continue;
      }
      const leg = distanceTenths(previous, location);
      previous = location;
      distance += leg;
      if (
        !equals(stop.distanceFromPreviousKm, leg / 10) ||
        !equals(stop.cumulativeDistanceKm, distance / 10) ||
        !equals(
          stop.arrivalMinutes,
          drivingMinutes(distance, input.rules) + service,
        )
      ) {
        issue(
          "LEG_TOTALS",
          `${label}, ${location.code}: netočna udaljenost ili vrijeme dolaska.`,
        );
      }

      for (const [actionIndex, action] of stop.actions.entries()) {
        const order = orders.get(action.orderCode);
        if (!order || action.sequence !== actionIndex + 1) {
          issue(
            "ACTION",
            `${label}: nepoznat nalog ili neispravan redni broj radnje.`,
          );
          continue;
        }
        const machineWeight = weights.get(order.machineCode)!;
        if (action.actionType === "PICKUP") {
          service += input.rules.pickupMinutes;
          if (location.code !== order.pickupLocationCode)
            issue(
              "ACTION_LOCATION",
              `${order.code}: pogrešna lokacija utovara.`,
            );
          if (picked.has(order.code))
            issue("DUPLICATE_PICKUP", `${order.code}: ponovljeni utovar.`);
          else {
            picked.add(order.code);
            onboard.add(order.code);
            weight += machineWeight;
          }
        } else if (action.actionType === "DELIVERY") {
          service += input.rules.deliveryMinutes;
          if (location.code !== order.deliveryLocationCode)
            issue(
              "ACTION_LOCATION",
              `${order.code}: pogrešna lokacija istovara.`,
            );
          if (!onboard.delete(order.code)) {
            issue(
              "PRECEDENCE_OR_TRUCK",
              `${order.code}: istovar bez prethodnog utovara u isto vozilo.`,
            );
          } else {
            weight -= machineWeight;
            delivered.add(order.code);
            completed++;
          }
        } else {
          issue("ACTION", `${order.code}: nepoznata vrsta radnje.`);
        }

        if (weight < 0 || weight > vehicle.maxPayloadKg) {
          issue("PAYLOAD", `${label}, ${order.code}: prekoračena nosivost.`);
        }
        if (onboard.size > vehicle.maxMachineCount) {
          issue(
            "MACHINE_COUNT",
            `${label}, ${order.code}: prekoračen broj strojeva.`,
          );
        }
        if (
          action.loadKgAfter !== weight ||
          action.machineCountAfter !== onboard.size
        ) {
          issue(
            "LOAD_TOTALS",
            `${label}, ${order.code}: netočno evidentirano stanje tereta.`,
          );
        }
      }
      if (
        !equals(
          stop.departureMinutes,
          drivingMinutes(distance, input.rules) + service,
        )
      ) {
        issue(
          "STOP_TIME",
          `${label}, ${location.code}: netočno vrijeme odlaska.`,
        );
      }
    }
    const driving = drivingMinutes(distance, input.rules);
    if (onboard.size || weight)
      issue("FINAL_LOAD", `${label} završava s teretom.`);
    if (!withinDrivingLimit(distance, input.rules))
      issue("DRIVING_LIMIT", `${label}: prekoračeno vrijeme vožnje.`);
    if (
      !equals(route.totalDistanceKm, distance / 10) ||
      !equals(route.drivingMinutes, driving) ||
      !equals(route.serviceMinutes, service) ||
      !equals(route.elapsedMinutes, driving + service) ||
      route.completedOrderCount !== completed
    ) {
      issue("ROUTE_TOTALS", `${label}: netočni zbrojevi rute.`);
    }
    totalDistance += distance;
  }

  if (seenVehicles.size !== vehicles.size)
    issue("VEHICLE", "Nedostaje ruta za jedno ili više vozila.");
  const unassigned = new Set<string>();
  for (const order of result.unassignedOrders) {
    if (
      !orders.has(order.orderCode) ||
      unassigned.has(order.orderCode) ||
      picked.has(order.orderCode) ||
      !order.explanation.trim()
    ) {
      issue(
        "ORDER_COVERAGE",
        `${order.orderCode}: neispravan zapis o nedodijeljenom nalogu.`,
      );
    }
    unassigned.add(order.orderCode);
  }
  for (const code of orders.keys()) {
    if (!delivered.has(code) && !unassigned.has(code))
      issue("ORDER_COVERAGE", `${code}: nedostaje ishod naloga.`);
  }
  if (
    delivered.size !== result.completedOrderCount ||
    orders.size !== result.inputOrderCount ||
    !equals(result.totalDistanceKm, totalDistance / 10) ||
    result.status !== (delivered.size === orders.size ? "COMPLETE" : "PARTIAL")
  ) {
    issue("RUN_TOTALS", "Netočni zbrojevi ili status plana.");
  }
  return { valid: issues.length === 0, issues };
}
