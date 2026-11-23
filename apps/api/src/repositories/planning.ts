import type {
  Location,
  Machine,
  NewOrder,
  OptimizationResult,
  OrderDetails,
  PlanningInput,
  RunSummary,
  SavedRun,
  Vehicle,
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
  readCatalog(): Promise<CatalogSnapshot>;
  createOrder(order: NewOrder): Promise<OrderDetails | null>;
  updateOrder(code: string, order: NewOrder): Promise<OrderDetails | null>;
  deleteOrder(code: string): Promise<void>;
  saveVehicle(vehicle: Vehicle, previousCode?: string): Promise<Vehicle>;
  deleteVehicle(code: string): Promise<void>;
  saveMachine(machine: Machine, previousCode?: string): Promise<Machine>;
  deleteMachine(code: string): Promise<void>;
  saveLocation(location: Location, previousCode?: string): Promise<Location>;
  deleteLocation(code: string): Promise<void>;
  saveRun(
    catalog: CatalogSnapshot,
    result: OptimizationResult,
    metadata: { name?: string; plannedStartAt: string },
  ): Promise<SavedRun>;
  listRuns(): Promise<RunSummary[]>;
  getRun(id: string): Promise<SavedRun | null>;
  deleteRun(id: string): Promise<boolean>;
}
