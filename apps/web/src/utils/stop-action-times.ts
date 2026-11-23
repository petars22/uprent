import type { PlanningInput, RouteStop } from "@up-rent/shared";

export function stopActionTimes(
  stop: RouteStop,
  rules: PlanningInput["rules"],
) {
  let completionMinutes = stop.arrivalMinutes;
  return stop.actions.map((action) => {
    completionMinutes +=
      action.actionType === "PICKUP"
        ? rules.pickupMinutes
        : rules.deliveryMinutes;
    return { action, completionMinutes };
  });
}
