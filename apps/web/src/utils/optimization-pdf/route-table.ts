import {
  count,
  duration,
  kg,
  km,
  locationName,
  scheduleTime,
  vehicleName,
} from "@/utils/format";
import { stopActionTimes } from "@/utils/stop-action-times";
import type {
  PlannedRoute,
  PlanningInput,
  RouteStop,
  StopAction,
} from "@up-rent/shared";
import type { TFunction } from "i18next";
import type { ContentTable, ContentText, TableCell } from "pdfmake/interfaces";

function actionLabel(
  action: StopAction | null,
  stop: RouteStop,
  route: PlannedRoute,
  t: TFunction,
) {
  if (action) return t(action.actionType === "PICKUP" ? "pickup" : "delivery");
  if (route.stops.length === 1) return t("idleAtBase");
  return t(stop.sequence === 1 ? "departure" : "return");
}

export function routeTable(
  route: PlannedRoute,
  input: PlanningInput,
  startAt: string | null,
  t: TFunction,
): ContentTable {
  const vehicle = input.vehicles.find(({ code }) => code === route.vehicleCode);
  const locations = new Map(
    input.locations.map((location) => [location.code, location]),
  );
  const machines = new Map(
    input.orders.map(({ code, machineCode }) => [code, machineCode]),
  );
  const columns = [
    "stop",
    "pdfActionCompletion",
    "orderMachine",
    "loadAfterAction",
    "machineCount",
    "leg",
    "fromDeparture",
    "arrivalDeparture",
    "dwellTime",
  ];
  const metrics = [
    [t("distance"), km(route.totalDistanceKm)],
    [t("driving"), duration(route.drivingMinutes)],
    [t("handling"), duration(route.serviceMinutes)],
    [t("workingTime"), duration(route.elapsedMinutes)],
    [t("completedOrders"), count(route.completedOrderCount)],
  ];
  const heading: ContentText[] = [
    {
      text: vehicle ? vehicleName(vehicle) : route.vehicleCode,
      bold: true,
      fontSize: 14,
    },
  ];
  if (vehicle) {
    heading.push({
      text: t("vehicleCapacity", {
        payload: kg(vehicle.maxPayloadKg),
        machines: count(vehicle.maxMachineCount),
      }),
      margin: [0, 3, 0, 0],
    });
  }
  heading.push({
    text: metrics.map(([label, value]) => `${label}: ${value}`).join("   ·   "),
    margin: [0, 4, 0, 0],
  });
  const body = route.stops.flatMap((stop) => {
    const location = locations.get(stop.locationCode);
    const stopName = `${count(stop.sequence)}. ${stop.locationCode}`;
    const stopText = location
      ? `${stopName}\n${locationName(location)}`
      : stopName;
    const arrival = scheduleTime(startAt, stop.arrivalMinutes);
    const departure = scheduleTime(startAt, stop.departureMinutes);
    const dwell = duration(stop.departureMinutes - stop.arrivalMinutes);
    const actions = stop.actions.length
      ? stopActionTimes(stop, input.rules)
      : [{ action: null, completionMinutes: stop.departureMinutes }];

    return actions.map(({ action, completionMinutes }, index): TableCell[] => {
      const machine = action && machines.get(action.orderCode);
      const first = index === 0;
      const label = actionLabel(action, stop, route, t);
      return [
        stopText,
        action
          ? `${label}\n${scheduleTime(startAt, completionMinutes)}`
          : label,
        action ? [action.orderCode, machine].filter(Boolean).join(" / ") : "-",
        { text: action ? kg(action.loadKgAfter) : "-", alignment: "right" },
        {
          text: action ? count(action.machineCountAfter) : "-",
          alignment: "right",
        },
        {
          text: first ? km(stop.distanceFromPreviousKm) : "",
          alignment: "right",
        },
        {
          text: first ? km(stop.cumulativeDistanceKm) : "",
          alignment: "right",
        },
        first ? `${arrival}\n${departure}` : "",
        first ? dwell : "",
      ];
    });
  });

  return {
    margin: [0, 8, 0, 8],
    fontSize: 9,
    layout: {
      hLineWidth: () => 0.5,
      hLineColor: () => "#d7d7d2",
      vLineWidth: () => 0,
      paddingTop: () => 5,
      paddingBottom: () => 5,
      paddingLeft: () => 7,
      paddingRight: () => 7,
    },
    table: {
      headerRows: 2,
      keepWithHeaderRows: body.length ? 1 : 0,
      dontBreakRows: true,
      widths: ["*", 92, 72, 57, 40, 49, 62, 112, 63],
      body: [
        [
          {
            colSpan: columns.length,
            fillColor: "#303030",
            color: "#ffffff",
            stack: heading,
          },
          ...columns.slice(1).map(() => ({})),
        ],
        columns.map((key) => ({
          text: t(key),
          bold: true,
          fillColor: "#eeeee9",
        })),
        ...body,
      ],
    },
  };
}
