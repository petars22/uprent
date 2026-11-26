import {
  GOOGLE_ALGORITHM,
  type Machine,
  type OptimizationResult,
  type OptimizationSettings,
  type PlanningInput,
  type PlannedRoute,
  type RouteStop,
  type Vehicle,
} from "@up-rent/shared";
import { z } from "zod";
import { ApiError } from "../middleware/errors.js";
import { googleFleet } from "./google-fleet.js";

function depot(input: PlanningInput) {
  const bases = input.locations.filter((l) => l.isBase);
  if (bases.length !== 1)
    throw new ApiError(422, "BASE_REQUIRED", "Odaberite jednu bazu.");
  return bases[0];
}

function compatibleVehicles(machine: Machine, vehicles: Vehicle[]) {
  if (
    machine.transportLengthM == null &&
    machine.transportWidthM == null &&
    !machine.requiredEquipment?.length
  )
    return undefined;
  return vehicles.flatMap((vehicle, index) => {
    const lengthFits =
      machine.transportLengthM == null ||
      machine.transportLengthM <=
        Math.min(vehicle.platformLengthM ?? 0, vehicle.lengthM ?? Infinity);
    const widthFits =
      machine.transportWidthM == null ||
      machine.transportWidthM <=
        Math.min(vehicle.platformWidthM ?? 0, vehicle.widthM ?? Infinity);
    const equipmentFits =
      machine.requiredEquipment?.every((item) =>
        vehicle.equipment?.includes(item),
      ) ?? true;
    return lengthFits && widthFits && equipmentFits ? [index] : [];
  });
}

export function googleModel(
  input: PlanningInput,
  start: string,
  fleet = googleFleet(input, start, []),
) {
  const locations = new Map(input.locations.map((l) => [l.code, l]));
  const machines = new Map(input.machines.map((m) => [m.code, m]));
  function point(code: string) {
    const location = locations.get(code);
    if (location?.latitude == null || location.longitude == null)
      throw new ApiError(
        422,
        "MISSING_GPS",
        `Unesite GPS koordinate lokacije ${code} u katalogu.`,
      );
    return { latitude: location.latitude, longitude: location.longitude };
  }
  const base = point(depot(input).code);
  const startMs = Math.floor(Date.parse(start) / 1000) * 1000;
  const globalStartTime = new Date(startMs).toISOString();
  const { rules } = input;
  const available = fleet.filter((slot) => slot.available);
  if (!available.length && fleet.some((slot) => slot.assignedCount))
    throw new ApiError(
      422,
      "NO_AVAILABLE_DRIVERS",
      "Nijedan dodijeljeni vozač nije slobodan za odabrani termin.",
    );
  if (!available.length)
    throw new ApiError(
      422,
      "NO_AVAILABLE_VEHICLES",
      "Nijedno odabrano vozilo nije raspoloživo u odabranom terminu.",
    );
  const maxActive = Math.min(input.orders.length, available.length);
  // Each served order has two visits. Across all vehicles there are exactly
  // 2 * servedOrders - activeVehicles consecutive visit-to-visit transitions.
  // At equal coverage, activating another truck therefore removes one charge.
  const visitTag = "order-visit";
  const rateScale = Math.max(
    1,
    ...input.vehicles.map((vehicle) =>
      Math.max(vehicle.costPerKm ?? 1, vehicle.costPerHour ?? 0),
    ),
  );
  const visitCost = 10_000 * maxActive;
  const skipCost = Math.max(10_000_000, (maxActive + 3) * visitCost);
  return {
    globalStartTime,
    globalEndTime: new Date(
      Math.max(...available.map((slot) => slot.until)),
    ).toISOString(),
    transitionAttributes:
      maxActive > 1
        ? [{ srcTag: visitTag, dstTag: visitTag, cost: visitCost }]
        : [],
    vehicles: input.vehicles.map((v, index) => {
      const slot = fleet[index];
      const from = new Date(slot.from).toISOString();
      return {
        label: v.code,
        startLocation: base,
        endLocation: base,
        costPerKilometer: (v.costPerKm ?? 1) / rateScale,
        costPerHour:
          v.costPerHour == null ? undefined : v.costPerHour / rateScale,
        ignore: slot.available ? undefined : true,
        startTimeWindows: slot.available
          ? [{ startTime: from, endTime: from }]
          : undefined,
        endTimeWindows: slot.available
          ? [{ startTime: from, endTime: new Date(slot.until).toISOString() }]
          : undefined,
        travelDurationLimit: slot.available
          ? {
              maxDuration:
                Math.min(
                  slot.maxDrivingMinutes * 60,
                  Math.floor((slot.until - slot.from) / 1000),
                ) + "s",
            }
          : undefined,
        breakRule: slot.breakRule,
        loadLimits: {
          kg: { maxLoad: String(v.maxPayloadKg) },
          machines: { maxLoad: String(v.maxMachineCount) },
        },
      };
    }),
    shipments: input.orders.map((order) => {
      const machine = machines.get(order.machineCode);
      if (machine === undefined)
        throw new ApiError(
          422,
          "INVALID_REFERENCE",
          "Nepoznat stroj: " + order.machineCode,
        );
      const eligible = compatibleVehicles(machine, input.vehicles);
      const ignored = eligible?.length === 0;
      return {
        label: order.code,
        penaltyCost: skipCost,
        ignore: ignored ? true : undefined,
        allowedVehicleIndices: ignored ? undefined : eligible,
        pickups: [
          {
            arrivalLocation: point(order.pickupLocationCode),
            tags: [visitTag],
            duration: rules.pickupMinutes * 60 + "s",
          },
        ],
        deliveries: [
          {
            arrivalLocation: point(order.deliveryLocationCode),
            tags: [visitTag],
            duration: rules.deliveryMinutes * 60 + "s",
          },
        ],
        loadDemands: {
          kg: { amount: String(machine.weightKg) },
          machines: { amount: "1" },
        },
      };
    }),
  };
}

const index = z.int().nonnegative().default(0);
const time = z.iso.datetime({ offset: true });
const transition = z.object({
  travelDuration: z
    .string()
    .regex(/^\d+(\.\d+)?s$/)
    .default("0s"),
  travelDistanceMeters: z.number().nonnegative().default(0),
  trafficInfoUnavailable: z.boolean().default(false),
});
const routeSchema = z.object({
  vehicleIndex: index,
  hasTrafficInfeasibilities: z.boolean().default(false),
  vehicleStartTime: time.optional(),
  vehicleEndTime: time.optional(),
  routePolyline: z.object({ points: z.string() }).optional(),
  visits: z
    .array(
      z.object({
        shipmentIndex: index,
        isPickup: z.boolean().default(false),
        startTime: time,
      }),
    )
    .default([]),
  transitions: z.array(transition).default([]),
});
const solution = z.object({
  routes: z.array(routeSchema).default([]),
  skippedShipments: z.array(z.object({ index })).default([]),
});
function invalid(): never {
  throw new ApiError(
    502,
    "GOOGLE_INVALID_RESULT",
    "Google je vratio neispravan raspored.",
  );
}

export function googleResult(
  input: PlanningInput,
  settings: OptimizationSettings,
  response: unknown,
  start: string,
  fleet = googleFleet(input, start, []),
): OptimizationResult {
  const parsed = solution.safeParse(response);
  if (!parsed.success) invalid();
  const base = depot(input);
  const byVehicle = new Map<number, z.infer<typeof routeSchema>>();
  for (const route of parsed.data.routes) {
    if (
      !input.vehicles[route.vehicleIndex] ||
      byVehicle.has(route.vehicleIndex)
    )
      invalid();
    byVehicle.set(route.vehicleIndex, route);
  }
  const picked = new Set<number>();
  const delivered = new Set<number>();
  const machines = new Map(
    input.machines.map((machine) => [machine.code, machine]),
  );
  const eligibility = input.orders.map((order) => {
    const machine = machines.get(order.machineCode);
    return machine && compatibleVehicles(machine, input.vehicles);
  });
  const startMs = Math.floor(Date.parse(start) / 1000) * 1000;
  const minutes = (date: string) => (Date.parse(date) - startMs) / 60000;
  const routes: PlannedRoute[] = input.vehicles.map((vehicle, i) => {
    const route = byVehicle.get(i);
    const slot = fleet[i];
    const routeStart = route?.visits.length
      ? route.vehicleStartTime
        ? minutes(route.vehicleStartTime)
        : (slot.from - startMs) / 60000
      : 0;
    const stops: RouteStop[] = [
      {
        sequence: 1,
        locationCode: base.code,
        distanceFromPreviousKm: 0,
        cumulativeDistanceKm: 0,
        arrivalMinutes: routeStart,
        departureMinutes: routeStart,
        actions: [],
      },
    ];
    const onboard = new Set<number>();
    let meters = 0,
      driving = 0,
      service = 0,
      weight = 0,
      completed = 0;
    function arrive(code: string, leg: z.infer<typeof transition>, at: string) {
      meters += leg.travelDistanceMeters;
      driving += parseFloat(leg.travelDuration) / 60;
      const last = stops[stops.length - 1];
      const arrival = route?.hasTrafficInfeasibilities
        ? Math.max(
            minutes(at),
            last.departureMinutes + parseFloat(leg.travelDuration) / 60,
          )
        : minutes(at);
      if (arrival < last.departureMinutes - 0.00001) invalid();
      if (
        last.locationCode === code &&
        leg.travelDistanceMeters === 0 &&
        Math.abs(arrival - last.departureMinutes) < 0.00001
      )
        return last;
      const stop: RouteStop = {
        sequence: stops.length + 1,
        locationCode: code,
        distanceFromPreviousKm: Math.round(leg.travelDistanceMeters / 100) / 10,
        cumulativeDistanceKm: Math.round(meters / 100) / 10,
        arrivalMinutes: arrival,
        departureMinutes: arrival,
        actions: [],
      };
      stops.push(stop);
      return stop;
    }
    if (route?.visits.length) {
      if (
        route.transitions.length !== route.visits.length + 1 ||
        !route.vehicleEndTime ||
        !slot.available ||
        routeStart < (slot.from - startMs) / 60000 - 1e-6
      )
        invalid();
      for (const [j, visit] of route.visits.entries()) {
        const id = visit.shipmentIndex,
          order = input.orders[id];
        if (!order) invalid();
        const mass = machines.get(order.machineCode)?.weightKg;
        if (mass === undefined) invalid();
        if (eligibility[id] && !eligibility[id].includes(i)) invalid();
        const pickup = visit.isPickup;
        if (pickup) {
          if (picked.has(id)) invalid();
          picked.add(id);
          onboard.add(id);
          weight += mass;
        } else {
          if (!onboard.delete(id)) invalid();
          delivered.add(id);
          weight -= mass;
          completed++;
        }
        if (
          weight > vehicle.maxPayloadKg ||
          onboard.size > vehicle.maxMachineCount
        )
          invalid();
        const stop = arrive(
          pickup ? order.pickupLocationCode : order.deliveryLocationCode,
          route.transitions[j],
          visit.startTime,
        );
        const handling = pickup
          ? input.rules.pickupMinutes
          : input.rules.deliveryMinutes;
        service += handling;
        stop.departureMinutes += handling;
        stop.actions.push({
          sequence: stop.actions.length + 1,
          orderCode: order.code,
          actionType: pickup ? "PICKUP" : "DELIVERY",
          loadKgAfter: weight,
          machineCountAfter: onboard.size,
        });
      }
      arrive(
        base.code,
        route.transitions[route.visits.length],
        route.vehicleEndTime,
      );
      if (
        stops[stops.length - 1].departureMinutes >
        (slot.until - startMs) / 60000 + 1e-6
      )
        throw new ApiError(
          422,
          "VEHICLE_AVAILABILITY_EXCEEDED",
          `Vozilo ${vehicle.code} ne može se vratiti unutar raspoloživog vremena.`,
        );
    }
    if (onboard.size) invalid();
    if (driving > slot.maxDrivingMinutes + 1e-6)
      throw new ApiError(
        422,
        "TRAFFIC_DRIVING_LIMIT",
        "Procijenjena vožnja s prometom prelazi dopušteno vrijeme vožnje.",
      );
    return {
      vehicleCode: vehicle.code,
      totalDistanceKm: Math.round(meters / 100) / 10,
      drivingMinutes: driving,
      serviceMinutes: service,
      elapsedMinutes: stops[stops.length - 1].departureMinutes - routeStart,
      completedOrderCount: completed,
      stops,
      roadPolyline: route?.routePolyline?.points,
    };
  });
  const skipped = new Set<number>();
  for (const { index } of parsed.data.skippedShipments) {
    if (!input.orders[index] || picked.has(index) || skipped.has(index))
      invalid();
    skipped.add(index);
  }
  eligibility.forEach((eligible, index) => {
    if (eligible?.length === 0) skipped.add(index);
  });
  const unassignedOrders = [...skipped].map((index) => {
    const incompatible = eligibility[index]?.length === 0;
    return {
      orderCode: input.orders[index].code,
      reasonCode: incompatible
        ? ("VEHICLE_REQUIREMENTS" as const)
        : ("NO_FEASIBLE_INSERTION" as const),
      explanation: incompatible
        ? "Nijedno odabrano vozilo nema odgovarajuću platformu i opremu."
        : "Google nije dodijelio nalog.",
    };
  });
  const completedOrderCount = delivered.size;
  const activeDriverCodes = new Set(
    routes.flatMap((route, index) => {
      const driver = fleet[index].selected;
      return route.completedOrderCount && driver ? [driver.code] : [];
    }),
  );
  const activeRoutes = parsed.data.routes.filter(
    (route) => route.visits.length > 0,
  );
  const roadLegs = activeRoutes
    .flatMap((route) => route.transitions)
    .filter(
      (leg) =>
        leg.travelDistanceMeters > 0 ||
        parseFloat(leg.travelDuration) > 0 ||
        leg.trafficInfoUnavailable,
    );
  if (completedOrderCount + skipped.size !== input.orders.length) invalid();
  const totalDistanceKm =
    Math.round(routes.reduce((n, r) => n + r.totalDistanceKm, 0) * 10) / 10;
  return {
    algorithm: GOOGLE_ALGORITHM,
    settings,
    routes,
    unassignedOrders,
    totalDistanceKm,
    completedOrderCount,
    inputOrderCount: input.orders.length,
    status: skipped.size ? "PARTIAL" : "COMPLETE",
    diagnostics: {
      driverAvailability: routes.map((route, index) => {
        const slot = fleet[index];
        const active = route.completedOrderCount > 0;
        const departure = startMs + route.stops[0].arrivalMinutes * 60_000;
        const arrival =
          startMs +
          route.stops[route.stops.length - 1].departureMinutes * 60_000;
        const selected = active ? slot.selected : undefined;
        return {
          vehicleCode: route.vehicleCode,
          assignedCount: slot.assignedCount,
          driversOnOtherRoutes:
            (!active &&
              slot.candidates.some((driver) =>
                activeDriverCodes.has(driver.code),
              )) ||
            undefined,
          selected: selected && { code: selected.code, name: selected.name },
          alternatives: slot.candidates
            .filter(
              (candidate) =>
                candidate.code !== selected?.code &&
                !activeDriverCodes.has(candidate.code) &&
                (!active ||
                  (candidate.from <= departure &&
                    candidate.until >= arrival &&
                    candidate.maxDrivingMinutes + 1e-6 >=
                      route.drivingMinutes)),
            )
            .map(({ code, name }) => ({ code, name })),
        };
      }),
      traffic: {
        roadLegs: roadLegs.length,
        unavailableLegs: roadLegs.filter((leg) => leg.trafficInfoUnavailable)
          .length,
        vehiclesAtRisk: activeRoutes
          .filter((route) => route.hasTrafficInfeasibilities)
          .map((route) => input.vehicles[route.vehicleIndex].code),
      },
      initialDistanceKm: totalDistanceKm,
      bestDistanceKm: totalDistanceKm,
      initialCompletedOrderCount: completedOrderCount,
      improvementPercent: null,
      iterations: 0,
      startsCompleted: 0,
      evaluatedCandidates: 0,
      evaluationBudgetReached: false,
    },
  };
}
