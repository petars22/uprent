import { count, duration, scheduleTime } from "@/utils/format";
import { stopActionTimes } from "@/utils/stop-action-times";
import type { PlannedRoute, PlanningInput } from "@up-rent/shared";
import { Tag } from "antd";
import { useTranslation } from "react-i18next";

export function LocationVisit({
  stop,
  route,
  rules,
  isBaseOnRoute,
  orders,
  startAt,
}: {
  stop: PlannedRoute["stops"][number];
  route: PlannedRoute;
  rules: PlanningInput["rules"];
  isBaseOnRoute: boolean;
  orders: ReadonlyMap<string, string>;
  startAt: string | null;
}) {
  const { t } = useTranslation();
  const isDeparture = isBaseOnRoute && stop === route.stops[0];
  const isReturn = isBaseOnRoute && stop === route.stops.at(-1);
  const visitLabel = isDeparture
    ? "visitDepartureDetails"
    : isReturn
      ? "visitReturnDetails"
      : "visitDetails";

  return (
    <li className="min-w-0 flex-[1_1_10rem]">
      <p className="text-muted-foreground">
        {t(visitLabel, {
          stop: count(stop.sequence),
          time: scheduleTime(
            startAt,
            isDeparture ? stop.departureMinutes : stop.arrivalMinutes,
          ),
        })}
      </p>
      <p className="text-muted-foreground">
        {!isDeparture && !isReturn && route.stops.length > 1 && (
          <>
            {t("visitDepartureTime", {
              time: scheduleTime(startAt, stop.departureMinutes),
            })}{" "}
            ·{" "}
          </>
        )}
        {t("visitDwellTime", {
          time: duration(stop.departureMinutes - stop.arrivalMinutes),
        })}
      </p>
      {stop.actions.length > 0 && (
        <ul className="mt-2 space-y-1">
          {stopActionTimes(stop, rules).map(({ action, completionMinutes }) => {
            const { sequence, actionType, orderCode } = action;
            const pickup = actionType === "PICKUP";
            return (
              <li key={sequence} className="flex flex-wrap items-center gap-2">
                <Tag color={pickup ? "gold" : "cyan"}>
                  {pickup ? t("pickup") : t("delivery")}
                </Tag>
                <strong>{orders.get(orderCode) ?? "—"}</strong>
                <span className="text-muted-foreground">{orderCode}</span>
                <span className="text-muted-foreground">
                  {t(startAt ? "actionCompletion" : "actionCompletionElapsed", {
                    time: scheduleTime(startAt, completionMinutes),
                  })}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </li>
  );
}
