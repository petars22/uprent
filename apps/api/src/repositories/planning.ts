import type {
  NewOrder,
  OptimizationResult,
  OrderDetails,
  PlanningInput,
  RunSummary,
  SavedRun,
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
  saveRun(
    catalog: CatalogSnapshot,
    result: OptimizationResult,
  ): Promise<SavedRun>;
  listRuns(): Promise<RunSummary[]>;
  getRun(id: string): Promise<SavedRun | null>;
}
