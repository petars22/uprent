import type { SavedRun, UnassignedOrder } from "@up-rent/shared";
import type { TFunction } from "i18next";
import { kg } from "./format";

export function unassignedReason(
  run: SavedRun,
  order: UnassignedOrder,
  t: TFunction,
) {
  switch (order.reasonCode) {
    case "VEHICLE_REQUIREMENTS":
      return t("vehicleRequirementsReason");
    case "VEHICLE_CAPACITY": {
      const match = run.input.orders.find(
        (candidate) => candidate.code === order.orderCode,
      );
      const machine = run.input.machines.find(
        (candidate) => candidate.code === match?.machineCode,
      );
      return machine
        ? t("overweightReason", { weight: kg(machine.weightKg) })
        : t("overweightReasonUnknown");
    }
    case "DRIVING_LIMIT":
      return t("driveLimitReason", {
        limit: run.input.rules.maxDrivingMinutes,
      });
    case "NO_FEASIBLE_INSERTION":
      return t("insertionReason");
  }
}
