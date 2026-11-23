import { count, duration, kg, km, scheduleTime } from "@/utils/format";
import type { PlannedRoute } from "@up-rent/shared";
import { Button, Table, Tag } from "antd";
import { useTranslation } from "react-i18next";

export function RouteStopsTable({
  route,
  name,
  orders,
  selected,
  onSelect,
  startAt,
}: {
  route: PlannedRoute;
  name: string;
  orders: ReadonlyMap<string, string>;
  selected?: string;
  onSelect: (code: string) => void;
  startAt: string | null;
}) {
  const { t } = useTranslation();
  const rows = route.stops.flatMap((stop) => {
    const actions = stop.actions.length ? stop.actions : [null];
    return actions.map((action, index) => ({
      stop,
      action,
      rowSpan: index === 0 ? actions.length : 0,
    }));
  });
  const stopCell = ({ rowSpan }: (typeof rows)[number]) => ({
    rowSpan,
    className: "align-top",
  });

  return (
    <Table
      aria-label={t("routeTable", { vehicle: name })}
      size="small"
      rowKey={({ stop, action }) => `${stop.sequence}-${action?.sequence ?? 0}`}
      rowClassName={({ stop }) =>
        selected === stop.locationCode ? "selected-route-stop" : ""
      }
      dataSource={rows}
      pagination={false}
      scroll={{ x: "max-content" }}
      columns={[
        {
          title: t("stop"),
          onCell: stopCell,
          render: (_, { stop }) => (
            <Button
              type="link"
              size="small"
              className="font-semibold"
              aria-pressed={selected === stop.locationCode}
              aria-label={t("routeStopButton", {
                vehicle: name,
                stop: count(stop.sequence),
                code: stop.locationCode,
              })}
              onClick={() => onSelect(stop.locationCode)}
            >
              {stop.sequence}. {stop.locationCode}
            </Button>
          ),
        },
        {
          title: t("action"),
          render: (_, { action, stop }) =>
            action ? (
              <Tag color={action.actionType === "PICKUP" ? "gold" : "cyan"}>
                {action.actionType === "PICKUP" ? t("pickup") : t("delivery")}
              </Tag>
            ) : route.stops.length === 1 ? (
              t("idleAtBase")
            ) : stop.sequence === 1 ? (
              t("departure")
            ) : (
              t("return")
            ),
        },
        {
          title: t("orderMachine"),
          render: (_, { action }) =>
            action
              ? `${action.orderCode} · ${orders.get(action.orderCode) ?? ""}`
              : "—",
        },
        {
          title: t("loadAfterAction"),
          render: (_, { action }) => (action ? kg(action.loadKgAfter) : "—"),
        },
        {
          title: t("machineCount"),
          render: (_, { action }) => action?.machineCountAfter ?? "—",
        },
        {
          title: t("leg"),
          onCell: stopCell,
          render: (_, { stop }) => km(stop.distanceFromPreviousKm),
        },
        {
          title: t("fromDeparture"),
          onCell: stopCell,
          render: (_, { stop }) => km(stop.cumulativeDistanceKm),
        },
        {
          title: t("arrivalDeparture"),
          onCell: stopCell,
          render: (_, { stop }) =>
            `${scheduleTime(startAt, stop.arrivalMinutes)} / ${scheduleTime(startAt, stop.departureMinutes)}`,
        },
        {
          title: t("dwellTime"),
          onCell: stopCell,
          render: (_, { stop }) =>
            duration(stop.departureMinutes - stop.arrivalMinutes),
        },
      ]}
    />
  );
}
