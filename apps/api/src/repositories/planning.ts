import type {
  Driver,
  DriverWrite,
  GoogleAnalytics,
  GoogleSolveOutcome,
  Location,
  Machine,
  NewOrder,
  OptimizationResult,
  OrderDetails,
  PlanningInput,
  RunSummary,
  SavedRun,
  Vehicle,
  VehicleWrite,
} from "@up-rent/shared";

export interface CatalogSnapshot {
  input: PlanningInput;
  references: {
    vehicles: Record<string, string>;
    locations: Record<string, string>;
    orders: Record<string, string>;
  };
}

export interface PlanningRepository {
  reserveGoogleSolve(request: GoogleSolveRequest): Promise<string | null>;
  finishGoogleSolve(
    id: string,
    outcome: Exclude<GoogleSolveOutcome, "PENDING">,
  ): Promise<void>;
  readGoogleUsage(month: string): Promise<GoogleUsageSnapshot>;
  readCatalog(): Promise<CatalogSnapshot>;
  createOrder(order: NewOrder): Promise<OrderDetails | null>;
  updateOrder(code: string, order: NewOrder): Promise<OrderDetails | null>;
  deleteOrder(code: string): Promise<void>;
  saveVehicle(vehicle: VehicleWrite, previousCode?: string): Promise<Vehicle>;
  deleteVehicle(code: string): Promise<void>;
  getVehiclePhoto(code: string): Promise<VehiclePhoto | null>;
  saveVehiclePhoto(code: string, photo: VehiclePhoto): Promise<void>;
  deleteVehiclePhoto(code: string): Promise<void>;
  listDrivers(): Promise<Driver[]>;
  saveDriver(driver: DriverWrite, previousCode?: string): Promise<Driver>;
  deleteDriver(code: string): Promise<void>;
  saveMachine(machine: Machine, previousCode?: string): Promise<Machine>;
  deleteMachine(code: string): Promise<void>;
  saveLocation(location: Location, previousCode?: string): Promise<Location>;
  deleteLocation(code: string): Promise<void>;
  saveRun(
    catalog: CatalogSnapshot,
    result: OptimizationResult,
    metadata: { name?: string; plannedStartAt: string; googleSolveId?: string },
  ): Promise<SavedRun>;
  listRuns(): Promise<RunSummary[]>;
  getRun(id: string): Promise<SavedRun | null>;
  deleteRun(id: string): Promise<boolean>;
}

export type GoogleSolveRequest = Pick<
  GoogleAnalytics["requests"][number],
  "vehicleCount" | "shipmentCount" | "estimatedUnits"
>;
export interface GoogleUsageSnapshot {
  months: string[];
  reservedShipments: number;
  requests: Omit<
    GoogleAnalytics["requests"][number],
    "estimatedCostCents" | "afterFreeCents"
  >[];
}

export interface VehiclePhoto {
  bytes: Uint8Array<ArrayBuffer>;
  mimeType: string;
}
