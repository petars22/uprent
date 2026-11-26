import {
  optimizationSettingsSchema,
  type OptimizationOptions,
  type OptimizationResult,
  type UnassignedOrder,
} from "@up-rent/shared";
import { createContext, type SearchContext } from "./input.js";
import {
  describeRoute,
  simulateRoute,
  type SearchRoute,
} from "./simulation.js";
import type { PlanningInput } from "@up-rent/shared";

export { distanceTenths } from "./distance.js";
export { InvalidPlanningInput } from "./input.js";
export { validateSolution } from "./validator.js";
export { createContext, type SearchContext } from "./input.js";
export { describeRoute, simulateRoute } from "./simulation.js";

interface Plan {
  routes: SearchRoute[];
  assigned: Set<number>;
  activeVehicles: number;
  distance: number;
}

interface Insertion {
  vehicle: number;
  route: SearchRoute;
  extraDistance: number;
}

interface Budget {
  used: number;
  max: number;
}

function plan(routes: SearchRoute[]): Plan {
  return {
    routes,
    assigned: new Set(
      routes.flatMap(({ actions }) => actions.filter((token) => token > 0)),
    ),
    activeVehicles: routes.filter(({ actions }) => actions.length > 0).length,
    distance: routes.reduce((total, route) => total + route.distance, 0),
  };
}

function comparePlans(a: Plan, b: Plan) {
  return (
    b.assigned.size - a.assigned.size ||
    b.activeVehicles - a.activeVehicles ||
    a.distance - b.distance
  );
}

function replaceRoute(
  routes: SearchRoute[],
  vehicle: number,
  route: SearchRoute,
) {
  return routes.with(vehicle, route);
}

function insertions(
  context: SearchContext,
  vehicle: number,
  route: SearchRoute,
  order: number,
  budget: Budget,
): Insertion[] {
  const truck = context.input.vehicles[vehicle];
  if (context.orders[order - 1].weight > truck.maxPayloadKg) return [];

  // Keep the two cheapest insertions; regret-2 compares the best with its runner-up.
  const best: Insertion[] = [];
  for (let pickup = 0; pickup <= route.actions.length; pickup++) {
    const withPickup = route.actions.toSpliced(pickup, 0, order);
    for (let delivery = pickup + 1; delivery <= withPickup.length; delivery++) {
      if (budget.used >= budget.max) return best;
      budget.used++;
      const actions = withPickup.toSpliced(delivery, 0, -order);
      const distance = simulateRoute(context, truck, actions);
      if (distance === null) continue;
      const insertion = {
        vehicle,
        route: { actions, distance },
        extraDistance: distance - route.distance,
      };
      if (!best.length || insertion.extraDistance < best[0].extraDistance)
        best.unshift(insertion);
      else if (
        best.length === 1 ||
        insertion.extraDistance < best[1].extraDistance
      )
        best.splice(1, 0, insertion);
      if (best.length > 2) best.pop();
    }
  }
  return best;
}

function placements(
  context: SearchContext,
  routes: SearchRoute[],
  order: number,
  budget: Budget,
) {
  return routes
    .flatMap((route, vehicle) =>
      insertions(context, vehicle, route, order, budget),
    )
    .sort((a, b) => a.extraDistance - b.extraDistance);
}

function fill(
  context: SearchContext,
  initial: Plan,
  budget: Budget,
  random?: () => number,
  preferIdleVehicles = true,
): Plan {
  let current = initial;
  while (
    current.assigned.size < context.orders.length &&
    budget.used < budget.max
  ) {
    const needsVehicle =
      preferIdleVehicles && current.activeVehicles < current.routes.length;
    const candidates = context.orders.flatMap(({ weight }, index) => {
      const order = index + 1;
      if (current.assigned.has(order)) return [];
      const allPlacements = placements(context, current.routes, order, budget);
      const idlePlacements = needsVehicle
        ? allPlacements.filter(
            ({ vehicle }) => !current.routes[vehicle].actions.length,
          )
        : [];
      const [best, next] = idlePlacements.length
        ? idlePlacements
        : allPlacements;
      if (!best) return [];
      const eligibleTrucks = context.input.vehicles.filter(
        (vehicle) => vehicle.maxPayloadKg >= weight,
      ).length;
      return [
        {
          best,
          activatesVehicle: idlePlacements.length > 0,
          eligibleTrucks,
          regret: next ? next.extraDistance - best.extraDistance : Infinity,
        },
      ];
    });
    if (!candidates.length) break;

    candidates.sort(
      (a, b) =>
        Number(b.activatesVehicle) - Number(a.activatesVehicle) ||
        Number(b.regret === Infinity) - Number(a.regret === Infinity) ||
        a.eligibleTrucks - b.eligibleTrucks ||
        b.regret - a.regret ||
        a.best.extraDistance - b.best.extraDistance,
    );
    const { best } =
      candidates[
        random ? Math.floor(random() * Math.min(3, candidates.length)) : 0
      ];
    current = plan(replaceRoute(current.routes, best.vehicle, best.route));
  }
  return current;
}

function without(
  context: SearchContext,
  current: Plan,
  vehicle: number,
  order: number,
) {
  const actions = current.routes[vehicle].actions.filter(
    (token) => Math.abs(token) !== order,
  );
  const distance = simulateRoute(
    context,
    context.input.vehicles[vehicle],
    actions,
  );
  return distance === null ? null : { actions, distance };
}

function improve(context: SearchContext, current: Plan, budget: Budget): Plan {
  let best = fill(context, current, budget);
  const resetRoutes = current.routes.flatMap((route, vehicle) =>
    route.actions
      .filter((token) => token > 0)
      .flatMap((order) => {
        const reduced = without(context, current, vehicle, order);
        return reduced ? [{ order, vehicle, reduced }] : [];
      }),
  );
  for (const { order, vehicle, reduced } of resetRoutes) {
    if (budget.used >= budget.max) return best;
    const routes = replaceRoute(current.routes, vehicle, reduced);
    for (const { vehicle: target, route } of placements(
      context,
      routes,
      order,
      budget,
    )) {
      const candidate = fill(
        context,
        plan(replaceRoute(routes, target, route)),
        budget,
      );
      if (comparePlans(candidate, best) < 0) best = candidate;
    }
  }

  for (const [index, first] of resetRoutes.entries()) {
    for (const second of resetRoutes.slice(index + 1)) {
      if (budget.used >= budget.max) return best;
      if (first.vehicle === second.vehicle) continue;
      const [left] = insertions(
        context,
        first.vehicle,
        first.reduced,
        second.order,
        budget,
      );
      if (!left) continue;
      const [right] = insertions(
        context,
        second.vehicle,
        second.reduced,
        first.order,
        budget,
      );
      if (!right) continue;
      const routes = replaceRoute(
        replaceRoute(current.routes, left.vehicle, left.route),
        right.vehicle,
        right.route,
      );
      const candidate = fill(context, plan(routes), budget);
      if (comparePlans(candidate, best) < 0) best = candidate;
    }
  }
  return best;
}

function seededRandom(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function unassignedOrders(
  context: SearchContext,
  best: Plan,
): UnassignedOrder[] {
  return context.orders.flatMap<UnassignedOrder>((order, index) => {
    const token = index + 1;
    if (best.assigned.has(token)) return [];
    const orderCode = order.code;
    const eligible = context.input.vehicles.filter(
      (truck) => truck.maxPayloadKg >= order.weight,
    );
    if (!eligible.length)
      return [
        {
          orderCode,
          reasonCode: "VEHICLE_CAPACITY",
          explanation: `Stroj mase ${order.weight} kg premašuje nosivost svakog vozila.`,
        },
      ];
    const fitsAlone = eligible.some(
      (truck) => simulateRoute(context, truck, [token, -token]) !== null,
    );
    if (!fitsAlone)
      return [
        {
          orderCode,
          reasonCode: "DRIVING_LIMIT",
          explanation: `Samostalna vožnja s povratkom u bazu prelazi ${context.rules.maxDrivingMinutes} min, a pretraga nije pronašla izvedivu zajedničku rutu.`,
        },
      ];
    return [
      {
        orderCode,
        reasonCode: "NO_FEASIBLE_INSERTION",
        explanation:
          "Pretraga nije pronašla raspored koji uključuje ovaj nalog uz ograničenja vozila i vremena vožnje.",
      },
    ];
  });
}

export function optimize(
  rawInput: PlanningInput,
  options: OptimizationOptions = {},
): OptimizationResult {
  const context = createContext(rawInput);
  const settings = optimizationSettingsSchema.parse(options);
  const budget = { used: 0, max: settings.maxEvaluations };
  const empty = plan(
    context.input.vehicles.map(() => ({ actions: [], distance: 0 })),
  );
  const initial = fill(context, empty, budget);
  let best = initial;
  const candidates = [initial];
  const random = seededRandom(settings.seed);

  for (
    let start = 1;
    start < settings.starts && budget.used < budget.max;
    start++
  ) {
    // Keep a distance-first start to explore plans the vehicle preference may miss.
    const candidate =
      start === 1 && context.input.vehicles.length > 1
        ? fill(context, empty, budget, undefined, false)
        : fill(context, empty, budget, random);
    if (comparePlans(candidate, best) < 0) best = candidate;
    candidates.push(candidate);
    if (!candidate.assigned.size) break;
  }

  candidates.sort(comparePlans);
  let iterations = 0;
  for (
    let round = 0;
    round < settings.maxIterations && budget.used < budget.max;
    round++
  ) {
    let changed = false;
    for (const [index, candidate] of candidates.entries()) {
      if (budget.used >= budget.max) break;
      const next = improve(context, candidate, budget);
      if (comparePlans(next, candidate) >= 0) continue;
      candidates[index] = next;
      if (comparePlans(next, best) < 0) best = next;
      changed = true;
    }
    iterations++;
    if (!changed) break;
  }

  return {
    algorithm: "regret-2-multistart-local-search-v3",
    status:
      best.assigned.size === context.orders.length ? "COMPLETE" : "PARTIAL",
    totalDistanceKm: best.distance / 10,
    completedOrderCount: best.assigned.size,
    inputOrderCount: context.orders.length,
    routes: best.routes.map((route, index) =>
      describeRoute(context, context.input.vehicles[index], route),
    ),
    unassignedOrders: unassignedOrders(context, best),
    settings,
    diagnostics: {
      initialDistanceKm: initial.distance / 10,
      initialCompletedOrderCount: initial.assigned.size,
      bestDistanceKm: best.distance / 10,
      improvementPercent:
        initial.assigned.size === best.assigned.size &&
        initial.activeVehicles === best.activeVehicles &&
        initial.distance > 0
          ? ((initial.distance - best.distance) / initial.distance) * 100
          : null,
      iterations,
      startsCompleted: candidates.length,
      evaluatedCandidates: budget.used,
      evaluationBudgetReached: budget.used >= budget.max,
    },
  };
}
