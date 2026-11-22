import {
  InvalidPlanningInput,
  optimize,
  validateSolution,
} from "@up-rent/optimizer";
import type {
  NewOrder,
  OptimizationSettings,
  OrderDetails,
} from "@up-rent/shared";
import type { PlanningRepository } from "../repositories/planning.js";
import { ApiError } from "../middleware/errors.js";

export function planningService(repository: PlanningRepository) {
  return {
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

    async createOrder(selection: NewOrder) {
      const order = await repository.createOrder(selection);
      if (!order)
        throw new ApiError(
          422,
          "INVALID_REFERENCE",
          "Odabrani stroj ili lokacija više nisu dostupni. Osvježite podatke i pokušajte ponovno.",
        );
      return order;
    },

    async createRun(settings: OptimizationSettings) {
      const catalog = await repository.readCatalog();
      try {
        const result = optimize(catalog.input, settings);
        const validation = validateSolution(catalog.input, result);
        if (!validation.valid) {
          throw new ApiError(
            500,
            "OPTIMIZATION_FAILED",
            "Provjera plana nije uspjela.",
            validation.issues,
          );
        }
        return await repository.saveRun(catalog, result);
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
    },

    async getRun(id: string) {
      const run = await repository.getRun(id);
      if (!run)
        throw new ApiError(
          404,
          "RUN_NOT_FOUND",
          "Plan optimizacije nije pronađen.",
        );
      return run;
    },

    listRuns: () => repository.listRuns(),
  };
}
