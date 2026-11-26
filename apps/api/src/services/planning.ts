import { randomUUID } from "node:crypto";
import { callGoogle } from "./google-optimization.js";
import { googleModel, googleResult } from "./google-model.js";
import { googleFleet } from "./google-fleet.js";
import { VEHICLE_LENGTH_LIMIT_M, vehicleDriverCodes } from "@up-rent/shared";
import {
  InvalidPlanningInput,
  optimize,
  validateSolution,
} from "@up-rent/optimizer";
import type {
  NewOrder,
  OptimizationPreview,
  OptimizationSelection,
  OptimizationSettings,
  OrderDetails,
  SavedRun,
} from "@up-rent/shared";
import type {
  CatalogSnapshot,
  PlanningRepository,
} from "../repositories/planning.js";
import { ApiError } from "../middleware/errors.js";

function runNotFound() {
  return new ApiError(404, "RUN_NOT_FOUND", "Plan optimizacije nije pronađen.");
}

function selectRecords<T extends { code: string }>(
  records: T[],
  references: Record<string, string>,
  codes: string[] | undefined,
  invalidSelection: ApiError,
) {
  if (!codes) return { records, references };
  const selected = new Set(codes);
  const filtered = records.filter(({ code }) => selected.has(code));
  if (filtered.length !== selected.size) throw invalidSelection;
  return {
    records: filtered,
    references: Object.fromEntries(
      Object.entries(references).filter(([code]) => selected.has(code)),
    ),
  };
}

export function planningService(repository: PlanningRepository) {
  const previews = new Map<
    string,
    {
      ownerId: string;
      plan: SavedRun & { plannedStartAt: string };
      googleResponse?: unknown;
      googleSolveId?: string;
      catalog: CatalogSnapshot;
      expiresAt: number;
      saving?: Promise<SavedRun>;
    }
  >();

  function previewFor(ownerId: string, id: string) {
    const preview = previews.get(id);
    if (
      !preview ||
      preview.ownerId !== ownerId ||
      preview.expiresAt <= Date.now()
    ) {
      throw new ApiError(
        404,
        "PREVIEW_NOT_FOUND",
        "Pregled optimizacije više nije dostupan. Pokrenite optimizaciju ponovno.",
      );
    }
    return preview;
  }

  async function selectCatalog({
    orderCodes,
    vehicleCodes,
  }: OptimizationSelection) {
    const catalog = await repository.readCatalog();
    if (!catalog.input.vehicles.length) {
      throw new ApiError(
        422,
        "INVALID_PLANNING_INPUT",
        "Dodajte barem jedno vozilo prije pokretanja optimizacije.",
      );
    }
    const orders = selectRecords(
      catalog.input.orders,
      catalog.references.orders,
      orderCodes,
      new ApiError(
        422,
        "INVALID_REFERENCE",
        "Neki od odabranih naloga više nisu dostupni. Osvježite popis i pokušajte ponovno.",
      ),
    );
    const vehicles = selectRecords(
      catalog.input.vehicles,
      catalog.references.vehicles,
      vehicleCodes,
      new ApiError(
        422,
        "INVALID_VEHICLE_REFERENCE",
        "Neka od odabranih vozila više nisu dostupna. Osvježite popis i pokušajte ponovno.",
      ),
    );
    const tooLong = vehicles.records.find(
      (vehicle) => (vehicle.lengthM ?? 0) > VEHICLE_LENGTH_LIMIT_M,
    );
    if (tooLong)
      throw new ApiError(
        422,
        "VEHICLE_LENGTH_LIMIT",
        `Vozilo ${tooLong.code} premašuje ograničenje unosa od ${VEHICLE_LENGTH_LIMIT_M} m. Ispravite duljinu vozila u katalogu.`,
      );
    return {
      input: {
        ...catalog.input,
        orders: orders.records,
        vehicles: vehicles.records,
      },
      references: {
        ...catalog.references,
        orders: orders.references,
        vehicles: vehicles.references,
      },
    };
  }

  async function calculateRun(
    settings: OptimizationSettings,
    selection: OptimizationSelection & { plannedStartAt: string },
  ) {
    const selectedCatalog = await selectCatalog(selection);
    try {
      let result;
      if (selection.provider === "google") {
        const drivers = selectedCatalog.input.vehicles.some(
          (vehicle) => vehicleDriverCodes(vehicle).length,
        )
          ? await repository.listDrivers()
          : [];
        const fleet = googleFleet(
          selectedCatalog.input,
          selection.plannedStartAt,
          drivers,
        );
        const { data: response, solveId } = await callGoogle(
          googleModel(selectedCatalog.input, selection.plannedStartAt, fleet),
          false,
          repository,
        );
        result = googleResult(
          selectedCatalog.input,
          settings,
          response,
          selection.plannedStartAt,
          fleet,
        );
        return {
          catalog: selectedCatalog,
          result,
          googleResponse: response,
          googleSolveId: solveId,
        };
      } else {
        result = optimize(selectedCatalog.input, settings);
      }
      const validation = validateSolution(selectedCatalog.input, result);
      if (!validation.valid) {
        throw new ApiError(
          500,
          "OPTIMIZATION_FAILED",
          "Provjera plana nije uspjela.",
          validation.issues,
        );
      }
      return { catalog: selectedCatalog, result };
    } catch (error) {
      if (error instanceof InvalidPlanningInput) {
        throw new ApiError(
          422,
          "INVALID_PLANNING_INPUT",
          error.message,
          error.issues,
        );
      }
      throw error;
    }
  }

  return {
    async validateGoogle(selection: OptimizationSelection) {
      const catalog = await selectCatalog(selection);
      try {
        const start = selection.plannedStartAt ?? new Date().toISOString();
        const drivers = catalog.input.vehicles.some(
          (vehicle) => vehicleDriverCodes(vehicle).length,
        )
          ? await repository.listDrivers()
          : [];
        const model = googleModel(
          catalog.input,
          start,
          googleFleet(catalog.input, start, drivers),
        );
        await callGoogle(model, true, repository);
        return { valid: true };
      } catch (error) {
        if (error instanceof InvalidPlanningInput)
          throw new ApiError(
            422,
            "INVALID_PLANNING_INPUT",
            error.message,
            error.issues,
          );
        throw error;
      }
    },
    async catalog() {
      const { input } = await repository.readCatalog();
      return input;
    },

    async orders(): Promise<OrderDetails[]> {
      const { input } = await repository.readCatalog();
      const machines = new Map(
        input.machines.map((machine) => [machine.code, machine]),
      );
      const locations = new Map(
        input.locations.map((location) => [location.code, location]),
      );
      return input.orders.map((order) => {
        const machine = machines.get(order.machineCode);
        const pickupLocation = locations.get(order.pickupLocationCode);
        const deliveryLocation = locations.get(order.deliveryLocationCode);
        if (!machine || !pickupLocation || !deliveryLocation) {
          throw new ApiError(
            422,
            "INVALID_REFERENCE",
            `Nalog ${order.code} upućuje na nepoznat stroj ili lokaciju.`,
          );
        }
        return { ...order, machine, pickupLocation, deliveryLocation };
      });
    },

    async saveOrder(selection: NewOrder, code?: string) {
      const order =
        code === undefined
          ? await repository.createOrder(selection)
          : await repository.updateOrder(code, selection);
      if (!order)
        throw new ApiError(
          422,
          "INVALID_REFERENCE",
          "Odabrani stroj ili lokacija više nisu dostupni. Osvježite podatke i pokušajte ponovno.",
        );
      return order;
    },

    async createRun(
      settings: OptimizationSettings,
      selection: OptimizationSelection,
    ) {
      const plannedStartAt = new Date(
        selection.plannedStartAt ?? Date.now(),
      ).toISOString();
      const { catalog, result, googleSolveId } = await calculateRun(settings, {
        ...selection,
        plannedStartAt,
      });
      return repository.saveRun(catalog, result, {
        plannedStartAt,
        googleSolveId,
      });
    },

    async createPreview(
      ownerId: string,
      settings: OptimizationSettings,
      selection: OptimizationSelection,
    ): Promise<OptimizationPreview> {
      const plannedStartAt = new Date(
        selection.plannedStartAt ?? Date.now(),
      ).toISOString();
      const { catalog, result, googleResponse, googleSolveId } =
        await calculateRun(settings, {
          ...selection,
          plannedStartAt,
        });
      const now = Date.now();
      for (const [id, preview] of previews) {
        if (preview.expiresAt <= now) previews.delete(id);
      }
      if (previews.size >= 100) {
        const oldestId = previews.keys().next().value;
        if (oldestId !== undefined) previews.delete(oldestId);
      }
      const plan = {
        ...result,
        id: randomUUID(),
        name: null,
        plannedStartAt,
        createdAt: new Date(now).toISOString(),
        input: catalog.input,
      };
      previews.set(plan.id, {
        ownerId,
        plan,
        googleResponse,
        googleSolveId,
        catalog,
        expiresAt: now + 30 * 60_000,
      });
      return { ...plan, googleResponse };
    },

    getPreview(ownerId: string, id: string): OptimizationPreview {
      const { plan, googleResponse } = previewFor(ownerId, id);
      return { ...plan, googleResponse };
    },

    savePreview(ownerId: string, id: string, name: string) {
      const preview = previewFor(ownerId, id);
      preview.saving ??= repository
        .saveRun(preview.catalog, preview.plan, {
          name,
          plannedStartAt: preview.plan.plannedStartAt,
          googleSolveId: preview.googleSolveId,
        })
        .catch((error: unknown) => {
          preview.saving = undefined;
          throw error;
        });
      return preview.saving;
    },

    async getRun(id: string) {
      const run = await repository.getRun(id);
      if (!run) throw runNotFound();
      return run;
    },

    async deleteRun(id: string) {
      if (!(await repository.deleteRun(id))) throw runNotFound();
    },

    listRuns: () => repository.listRuns(),
  };
}
