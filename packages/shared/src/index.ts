import { z } from "zod";

const username = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9][a-z0-9_.-]{2,31}$/);
export const loginSchema = z.strictObject({
  username,
  password: z.string().min(1).max(128),
});
export const registrationSchema = loginSchema.extend({
  password: z.string().min(12).max(128),
});
export type Credentials = z.infer<typeof loginSchema>;
export interface AuthUser {
  id: string;
  username: string;
}

const code = z.string().min(1);
export const vehicleSchema = z.object({
  code,
  name: z.string().min(1),
  maxPayloadKg: z.int().positive(),
  maxMachineCount: z.int().positive(),
});
export const machineSchema = z.object({ code, weightKg: z.int().positive() });
export const locationSchema = z.object({
  code,
  name: z.string().min(1),
  xKm: z.number(),
  yKm: z.number(),
  isBase: z.boolean(),
});
export const orderSchema = z.object({
  code,
  machineCode: code,
  pickupLocationCode: code,
  deliveryLocationCode: code,
});
export const newOrderSchema = orderSchema.omit({ code: true }).strict();
export const drivingRulesSchema = z.object({
  averageSpeedKmh: z.number().positive(),
  maxDrivingMinutes: z.number().nonnegative(),
  pickupMinutes: z.number().nonnegative(),
  deliveryMinutes: z.number().nonnegative(),
});
export const DEFAULT_RULES = {
  averageSpeedKmh: 60,
  maxDrivingMinutes: 540,
  pickupMinutes: 20,
  deliveryMinutes: 20,
} as const;

export const planningInputSchema = z.object({
  vehicles: z.array(vehicleSchema).min(1),
  machines: z.array(machineSchema),
  locations: z.array(locationSchema),
  orders: z.array(orderSchema),
  rules: drivingRulesSchema,
});
export const optimizationSettingsSchema = z.strictObject({
  seed: z.int().min(0).max(4_294_967_295).default(42),
  maxIterations: z.int().min(0).max(100).default(12),
  starts: z.int().min(1).max(20).default(6),
  maxEvaluations: z.int().min(1).max(300_000).default(75_000),
});
export const DEFAULT_SETTINGS = optimizationSettingsSchema.parse({});

export type Vehicle = z.infer<typeof vehicleSchema>;
export type Machine = z.infer<typeof machineSchema>;
export type Location = z.infer<typeof locationSchema>;
export type TransportOrder = z.infer<typeof orderSchema>;
export type NewOrder = z.infer<typeof newOrderSchema>;
export type PlanningInput = z.infer<typeof planningInputSchema>;
export type DrivingRules = z.infer<typeof drivingRulesSchema>;
export type OptimizationSettings = z.infer<typeof optimizationSettingsSchema>;
export type OptimizationOptions = Partial<OptimizationSettings>;

export interface OrderDetails extends TransportOrder {
  machine: Machine;
  pickupLocation: Location;
  deliveryLocation: Location;
}

export type ActionType = "PICKUP" | "DELIVERY";
export type RunStatus = "COMPLETE" | "PARTIAL";
export type UnassignedReason =
  "VEHICLE_CAPACITY" | "DRIVING_LIMIT" | "NO_FEASIBLE_INSERTION";

export interface StopAction {
  sequence: number;
  orderCode: string;
  actionType: ActionType;
  loadKgAfter: number;
  machineCountAfter: number;
}

export interface RouteStop {
  sequence: number;
  locationCode: string;
  distanceFromPreviousKm: number;
  cumulativeDistanceKm: number;
  arrivalMinutes: number;
  departureMinutes: number;
  actions: StopAction[];
}

export interface PlannedRoute {
  vehicleCode: string;
  totalDistanceKm: number;
  drivingMinutes: number;
  serviceMinutes: number;
  elapsedMinutes: number;
  completedOrderCount: number;
  stops: RouteStop[];
}

export interface UnassignedOrder {
  orderCode: string;
  reasonCode: UnassignedReason;
  explanation: string;
}

export interface Diagnostics {
  initialDistanceKm: number;
  initialCompletedOrderCount: number;
  bestDistanceKm: number;
  improvementPercent: number | null;
  iterations: number;
  startsCompleted: number;
  evaluatedCandidates: number;
  evaluationBudgetReached: boolean;
}

export interface OptimizationResult {
  algorithm: string;
  status: RunStatus;
  totalDistanceKm: number;
  completedOrderCount: number;
  inputOrderCount: number;
  routes: PlannedRoute[];
  unassignedOrders: UnassignedOrder[];
  settings: OptimizationSettings;
  diagnostics: Diagnostics;
}

export type RunSummary = Pick<
  OptimizationResult,
  | "algorithm"
  | "status"
  | "totalDistanceKm"
  | "completedOrderCount"
  | "inputOrderCount"
> & { id: string; createdAt: string };

export type SavedRun = OptimizationResult &
  RunSummary & { input: PlanningInput };

export type ApiResponse<T> =
  { data: T } | { error: { code: string; message: string; details?: unknown } };
