import { DEFAULT_RULES, type PlanningInput } from "@up-rent/shared";
import { demoInput } from "@up-rent/shared/demo";
import { describe, expect, it } from "vitest";
import {
  distanceTenths,
  InvalidPlanningInput,
  optimize,
  validateSolution,
} from "./index.js";
import { createContext } from "./input.js";
import { simulateRoute } from "./simulation.js";

const location = (code: string, xKm = 0, yKm = 0) => ({
  code,
  name: code,
  xKm,
  yKm,
  isBase: code === "L0",
});

function small(overrides: Partial<PlanningInput> = {}): PlanningInput {
  return {
    rules: DEFAULT_RULES,
    vehicles: [
      { code: "A", name: "Kamion A", maxPayloadKg: 3500, maxMachineCount: 2 },
    ],
    machines: [
      { code: "M01", weightKg: 2000 },
      { code: "M02", weightKg: 1800 },
    ],
    locations: [location("L0"), location("L1", 3, 8), location("L2", 8, 8)],
    orders: [
      {
        code: "N01",
        machineCode: "M01",
        pickupLocationCode: "L1",
        deliveryLocationCode: "L2",
      },
      {
        code: "N02",
        machineCode: "M02",
        pickupLocationCode: "L1",
        deliveryLocationCode: "L2",
      },
    ],
    ...overrides,
  };
}

function validationCodes(
  input: PlanningInput,
  result: ReturnType<typeof optimize>,
) {
  return validateSolution(input, result).issues.map(({ code }) => code);
}

describe("route constraints", () => {
  it("uses every available truck for a feasible split even when a single route is shorter", () => {
    const input = small();
    const [truckA, truckB] = demoInput.vehicles;
    input.vehicles = [
      truckA,
      truckB,
      { ...truckB, code: "C", name: "Kamion C" },
    ];
    input.orders.push({ ...input.orders[0], code: "N03" });
    const settings = { starts: 1, maxIterations: 0 };
    const result = optimize(input, settings);
    const single = optimize(
      { ...input, vehicles: [input.vehicles[1]] },
      settings,
    );
    expect(result.completedOrderCount).toBe(3);
    expect(
      result.routes.map(({ completedOrderCount }) => completedOrderCount),
    ).toEqual([1, 1, 1]);
    expect(result.totalDistanceKm).toBeGreaterThan(single.totalDistanceKm);
    expect(validateSolution(input, result).valid).toBe(true);
  });

  it("keeps a truck idle when its capacity rules out every order", () => {
    const input = small({
      vehicles: demoInput.vehicles,
      machines: [
        { code: "M01", weightKg: 4000 },
        { code: "M02", weightKg: 5000 },
      ],
    });
    const result = optimize(input);
    expect(
      result.routes.map(({ completedOrderCount }) => completedOrderCount),
    ).toEqual([0, 2]);
    expect(validateSolution(input, result).valid).toBe(true);
  });

  it("rejects an overweight candidate and independently detects a payload violation", () => {
    const input = small();
    const context = createContext(input);
    expect(
      simulateRoute(context, input.vehicles[0], [1, 2, -1, -2]),
    ).toBeNull();
    const relaxed = small({
      vehicles: [{ ...input.vehicles[0], maxPayloadKg: 4000 }],
    });
    const result = optimize(relaxed);
    expect(validationCodes(input, result)).toContain("PAYLOAD");
    expect(validateSolution(input, optimize(input)).valid).toBe(true);
  });

  it("rejects excessive concurrent machines even when weight fits", () => {
    const input = small();
    const relaxed = small({
      vehicles: [{ ...input.vehicles[0], maxPayloadKg: 4000 }],
    });
    const limited = small({
      vehicles: [{ ...relaxed.vehicles[0], maxMachineCount: 1 }],
    });
    expect(
      simulateRoute(
        createContext(limited),
        limited.vehicles[0],
        [1, 2, -1, -2],
      ),
    ).toBeNull();
    expect(validationCodes(limited, optimize(relaxed))).toContain(
      "MACHINE_COUNT",
    );
  });

  it("rejects delivery before pickup at the same location", () => {
    const input = small();
    input.orders = [{ ...input.orders[0], deliveryLocationCode: "L1" }];
    const result = optimize(input);
    const [pickup, delivery] = result.routes[0].stops[1].actions;
    result.routes[0].stops[1].actions = [
      { ...delivery, sequence: 1 },
      { ...pickup, sequence: 2 },
    ];
    expect(validationCodes(input, result)).toContain("PRECEDENCE_OR_TRUCK");
  });

  it("rejects pickup and delivery split across trucks", () => {
    const input = small({
      vehicles: demoInput.vehicles,
      orders: [small().orders[0]],
    });
    const result = optimize(input);
    const loaded = result.routes.find((route) => route.completedOrderCount)!;
    const other = result.routes.find((route) => route !== loaded)!;
    const stops = structuredClone(loaded.stops);
    loaded.stops[2].actions = [];
    stops[1].actions = [];
    other.stops = stops;
    expect(validationCodes(input, result)).toContain("PRECEDENCE_OR_TRUCK");
    expect(validationCodes(input, result)).toContain("FINAL_LOAD");
  });

  it("requires each truck to start and finish at base and allows an empty route", () => {
    const input = small({
      vehicles: demoInput.vehicles,
      orders: [small().orders[0]],
    });
    const result = optimize(input);
    const empty = result.routes.find((route) => !route.completedOrderCount)!;
    expect(empty.stops.map(({ locationCode }) => locationCode)).toEqual(["L0"]);
    expect(empty.totalDistanceKm).toBe(0);
    const loaded = result.routes.find((route) => route.completedOrderCount)!;
    expect(loaded.stops[0].locationCode).toBe("L0");
    expect(loaded.stops.pop()?.locationCode).toBe("L0");
    expect(validationCodes(input, result)).toContain("BASE");
  });

  it("includes the return leg in the 540 min driving cap and excludes service", () => {
    const input = small({
      locations: [location("L0"), location("L1", 271), location("L2", 271)],
      orders: [small().orders[0]],
    });
    const result = optimize(input);
    expect(result.unassignedOrders[0].reasonCode).toBe("DRIVING_LIMIT");
    const relaxed = {
      ...input,
      rules: { ...DEFAULT_RULES, maxDrivingMinutes: 542 },
    };
    expect(validationCodes(input, optimize(relaxed))).toContain(
      "DRIVING_LIMIT",
    );
    input.locations = [
      location("L0"),
      location("L1", 270),
      location("L2", 270),
    ];
    const limit = optimize(input);
    expect(limit.status).toBe("COMPLETE");
    expect(limit.routes[0]).toMatchObject({
      drivingMinutes: 540,
      elapsedMinutes: 580,
    });
    expect(validateSolution(input, limit).valid).toBe(true);
  });

  it("rounds every Euclidean leg before summing", () => {
    expect(distanceTenths(location("L0"), location("L1", 3, 8))).toBe(85);
    const input = small({
      locations: [location("L0"), location("L1", 1, 1), location("L2", 2, 2)],
      orders: [small().orders[0]],
    });
    const route = optimize(input).routes[0];
    expect(route.stops.map((stop) => stop.distanceFromPreviousKm)).toEqual([
      0, 1.4, 1.4, 2.8,
    ]);
    expect(route.totalDistanceKm).toBe(5.6);
    expect(route.drivingMinutes).toBe(5.6);
  });

  it("preserves every load and service operation when actions share stops", () => {
    const input = small({
      vehicles: [{ ...small().vehicles[0], maxPayloadKg: 4000 }],
    });
    const [route] = optimize(input).routes;
    expect(route.serviceMinutes).toBe(80);
    const [, pickup, delivery] = route.stops;
    expect(pickup.actions.map((action) => action.machineCountAfter)).toEqual([
      1, 2,
    ]);
    expect(pickup.actions[1].loadKgAfter).toBe(3800);
    expect(delivery.actions.map((action) => action.machineCountAfter)).toEqual([
      1, 0,
    ]);
    expect(delivery.actions[1].loadKgAfter).toBe(0);
    expect(pickup.departureMinutes - pickup.arrivalMinutes).toBeCloseTo(40);
  });

  it("rejects duplicate pickup, missing coverage, and incorrect reported totals", () => {
    const input = small({ orders: [small().orders[0]] });
    const result = optimize(input);
    const actions = result.routes[0].stops[1].actions;
    actions.push({ ...actions[0], sequence: 2 });
    result.totalDistanceKm = 0;
    expect(validationCodes(input, result)).toEqual(
      expect.arrayContaining(["DUPLICATE_PICKUP", "RUN_TOTALS"]),
    );
    expect(
      validationCodes(input, optimize({ ...input, orders: [] })),
    ).toContain("ORDER_COVERAGE");
  });
});

describe("optimization", () => {
  it("plans all demo orders and assigns M06–M10 to B", () => {
    const result = optimize(demoInput);
    expect(validateSolution(demoInput, result)).toEqual({
      valid: true,
      issues: [],
    });
    expect(result).toMatchObject({
      status: "COMPLETE",
      completedOrderCount: 10,
      unassignedOrders: [],
    });
    const totals = result.routes.map((route) => {
      expect(
        route.stops.reduce(
          (sum, stop) => sum + Math.round(stop.distanceFromPreviousKm * 10),
          0,
        ),
      ).toBe(Math.round(route.totalDistanceKm * 10));
      return Math.round(route.totalDistanceKm * 10);
    });
    expect(result.totalDistanceKm).toBe(
      totals.reduce((first, second) => first + second) / 10,
    );
    const deliveries = result.routes.flatMap((route) =>
      route.stops.flatMap((stop) =>
        stop.actions
          .filter((action) => action.actionType === "DELIVERY")
          .map((action) => action.orderCode),
      ),
    );
    expect(deliveries.sort()).toEqual(demoInput.orders.map(({ code }) => code));
    const truckB = result.routes.find((route) => route.vehicleCode === "B")!;
    expect(
      truckB.stops.flatMap((stop) =>
        stop.actions.map(({ orderCode }) => orderCode),
      ),
    ).toEqual(expect.arrayContaining(["N06", "N07", "N08", "N09", "N10"]));
    for (const order of [6, 7, 8, 9, 10]) {
      expect(
        simulateRoute(createContext(demoInput), demoInput.vehicles[0], [
          order,
          -order,
        ]),
      ).toBeNull();
    }
    expect(
      simulateRoute(createContext(demoInput), demoInput.vehicles[1], [10, -10]),
    ).not.toBeNull();
  });

  it("reports an overweight order with a meaningful reason alongside completed orders", () => {
    const input = structuredClone(demoInput);
    input.machines.push({ code: "M11", weightKg: 10_001 });
    input.orders.push({ ...input.orders[0], code: "N11", machineCode: "M11" });
    const result = optimize(input);
    expect(result.status).toBe("PARTIAL");
    expect(result.completedOrderCount).toBe(10);
    expect(result.unassignedOrders).toEqual([
      {
        orderCode: "N11",
        reasonCode: "VEHICLE_CAPACITY",
        explanation: expect.stringContaining("10001 kg"),
      },
    ]);
    expect(validateSolution(input, result).valid).toBe(true);
  });

  it("is deterministic for a seed and exhausts a small work budget safely", () => {
    const settings = { seed: 1465, starts: 3, maxIterations: 2 };
    expect(optimize(demoInput, settings)).toEqual(
      optimize(demoInput, settings),
    );
    const result = optimize(demoInput, { maxEvaluations: 1 });
    expect(result.diagnostics).toMatchObject({
      evaluatedCandidates: 1,
      evaluationBudgetReached: true,
    });
    expect(validateSolution(demoInput, result).valid).toBe(true);
  });

  it("improves the single-start greedy solution through local search", () => {
    const initial = optimize(demoInput, { starts: 1, maxIterations: 0 });
    const improved = optimize(demoInput, { starts: 1, maxIterations: 12 });
    expect(improved.completedOrderCount).toBe(initial.completedOrderCount);
    expect(improved.totalDistanceKm).toBeLessThan(initial.totalDistanceKm);
    expect(validateSolution(demoInput, improved).valid).toBe(true);
  });

  it("rejects unknown references and ambiguous bases", () => {
    const input = small();
    input.orders[0].machineCode = "unknown";
    input.locations[1].isBase = true;
    expect(() => optimize(input)).toThrow(InvalidPlanningInput);
  });
});
