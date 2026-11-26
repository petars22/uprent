import type { PlanningInput, UnassignedOrder } from "@up-rent/shared";
import type { TFunction } from "i18next";
import { count, kg } from "./format";

export function unassignedOrderReason(
  order: UnassignedOrder,
  input: PlanningInput,
  t: TFunction,
) {
  switch (order.reasonCode) {
    case "VEHICLE_REQUIREMENTS":
      return t("vehicleRequirementsReason");
    case "VEHICLE_CAPACITY": {
      const transport = input.orders.find(
        ({ code }) => code === order.orderCode,
      );
      const machine = input.machines.find(
        ({ code }) => code === transport?.machineCode,
      );
      return machine
        ? t("overweightReason", { weight: kg(machine.weightKg) })
        : t("overweightReasonUnknown");
    }
    case "DRIVING_LIMIT":
      return t("driveLimitReason", {
        limit: count(input.rules.maxDrivingMinutes),
      });
    case "NO_FEASIBLE_INSERTION":
      return t("insertionReason");
  }
}
