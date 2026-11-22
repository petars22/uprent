import {
  planningInputSchema,
  type DrivingRules,
  type PlanningInput,
} from "@up-rent/shared";
import { distanceTenths } from "./distance.js";

export class InvalidPlanningInput extends Error {
  constructor(public readonly issues: string[]) {
    super("Ulazni podaci za planiranje nisu valjani.");
    this.name = "InvalidPlanningInput";
  }
}

export function checkInput(value: PlanningInput): PlanningInput {
  const parsed = planningInputSchema.safeParse(value);
  if (!parsed.success)
    throw new InvalidPlanningInput(
      parsed.error.issues.map(
        (issue) => `Neispravno polje: ${issue.path.join(".")}.`,
      ),
    );

  const input = parsed.data;
  const issues: string[] = [];
  for (const records of [
    input.vehicles,
    input.locations,
    input.machines,
    input.orders,
  ]) {
    const codes = new Set<string>();
    for (const record of records) {
      if (codes.has(record.code))
        issues.push(`Oznaka ${record.code} pojavljuje se više puta.`);
      codes.add(record.code);
    }
  }
  if (input.locations.filter(({ isBase }) => isBase).length !== 1) {
    issues.push("Potrebno je definirati točno jednu bazu.");
  }
  const machines = new Set(input.machines.map(({ code }) => code));
  const locations = new Set(input.locations.map(({ code }) => code));
  for (const order of input.orders) {
    if (!machines.has(order.machineCode))
      issues.push(`Nalog ${order.code} upućuje na nepoznat stroj.`);
    if (
      !locations.has(order.pickupLocationCode) ||
      !locations.has(order.deliveryLocationCode)
    ) {
      issues.push(`Nalog ${order.code} upućuje na nepoznatu lokaciju.`);
    }
  }
  if (issues.length) throw new InvalidPlanningInput(issues);

  return {
    ...input,
    vehicles: input.vehicles.toSorted(byCode),
    machines: input.machines.toSorted(byCode),
    locations: input.locations.toSorted(byCode),
    orders: input.orders.toSorted(byCode),
  };
}

function byCode(a: { code: string }, b: { code: string }) {
  return a.code < b.code ? -1 : Number(a.code > b.code);
}

export interface SearchOrder {
  code: string;
  weight: number;
  pickup: number;
  delivery: number;
}

export interface SearchContext {
  input: PlanningInput;
  orders: SearchOrder[];
  locations: string[];
  distances: number[][];
  base: number;
  rules: DrivingRules;
}

export function createContext(raw: PlanningInput): SearchContext {
  const input = checkInput(raw);
  const locations = input.locations.map(({ code }) => code);
  const indices = new Map(locations.map((code, index) => [code, index]));
  const weights = new Map(
    input.machines.map(({ code, weightKg }) => [code, weightKg]),
  );
  const distances = input.locations.map((from) =>
    input.locations.map((to) => distanceTenths(from, to)),
  );
  if (distances.some((row) => row.some((leg) => !Number.isSafeInteger(leg)))) {
    throw new InvalidPlanningInput([
      "Udaljenost između lokacija izvan je podržanog raspona.",
    ]);
  }
  return {
    input,
    orders: input.orders.map((order) => ({
      code: order.code,
      // checkInput verifies the references before constructing the search index.
      weight: weights.get(order.machineCode)!,
      pickup: indices.get(order.pickupLocationCode)!,
      delivery: indices.get(order.deliveryLocationCode)!,
    })),
    locations,
    distances,
    base: input.locations.findIndex(({ isBase }) => isBase),
    rules: input.rules,
  };
}
