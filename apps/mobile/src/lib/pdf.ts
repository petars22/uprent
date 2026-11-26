import type { SavedRun } from "@up-rent/shared";
import { stopActionTimes } from "@up-rent/shared/stop-action-times";
import {
  date,
  duration,
  kg,
  km,
  scheduleStart,
  scheduleTime,
  scheduleTimeZone,
  vehicleName,
} from "./format";
import i18n from "./i18n";
import { unassignedReason } from "./run-details";

function html(value: string | number) {
  return String(value).replace(
    /[&<>"']/g,
    (character) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        character
      ] ?? character,
  );
}

function tableRow(values: (string | number)[], tag: "td" | "th" = "td") {
  return (
    "<tr>" +
    values
      .map((value) => "<" + tag + ">" + html(value) + "</" + tag + ">")
      .join("") +
    "</tr>"
  );
}

function makeReport(run: SavedRun) {
  const t = i18n.t.bind(i18n);
  const headers = [
    "stop",
    "pdfActionCompletion",
    "orderMachine",
    "loadAfterAction",
    "machineCount",
    "leg",
    "fromDeparture",
    "arrivalDeparture",
    "dwellTime",
  ].map((key) => t(key));
  const start = run.plannedStartAt ?? null;
  const routes = run.routes.map((route) => {
    const vehicle = run.input.vehicles.find(
      (candidate) => candidate.code === route.vehicleCode,
    );
    const stops = route.stops.flatMap((stop, index) => {
      const place = stop.sequence + ". " + stop.locationCode;
      const timing = [
        km(stop.distanceFromPreviousKm),
        km(stop.cumulativeDistanceKm),
        scheduleTime(start, stop.arrivalMinutes) +
          " / " +
          scheduleTime(start, stop.departureMinutes),
        duration(stop.departureMinutes - stop.arrivalMinutes),
      ];
      if (!stop.actions.length)
        return [
          tableRow([
            place,
            t(
              route.stops.length === 1
                ? "idleAtBase"
                : index === 0
                  ? "departure"
                  : "return",
            ),
            "—",
            "—",
            "—",
            ...timing,
          ]),
        ];
      return stopActionTimes(stop, run.input.rules).map(
        ({ action, completionMinutes }, actionIndex) => {
          const order = run.input.orders.find(
            (candidate) => candidate.code === action.orderCode,
          );
          return tableRow([
            place,
            t(action.actionType === "PICKUP" ? "pickup" : "delivery") +
              " · " +
              scheduleTime(start, completionMinutes),
            [action.orderCode, order?.machineCode].filter(Boolean).join(" / "),
            kg(action.loadKgAfter),
            action.machineCountAfter,
            ...(actionIndex ? ["", "", "", ""] : timing),
          ]);
        },
      );
    });
    return (
      "<h2>" +
      html(vehicle ? vehicleName(vehicle) : route.vehicleCode) +
      "</h2><p>" +
      html(
        [
          t("distance") + " " + km(route.totalDistanceKm),
          t("driving") + " " + duration(route.drivingMinutes),
          t("handling") + " " + duration(route.serviceMinutes),
          t("workingTime") + " " + duration(route.elapsedMinutes),
          t("completedOrders") + " " + route.completedOrderCount,
        ].join(" · "),
      ) +
      "</p><table><thead>" +
      tableRow(headers, "th") +
      "</thead><tbody>" +
      stops.join("") +
      "</tbody></table>"
    );
  });
  const warnings = run.unassignedOrders.map(
    (order) =>
      "<li>" +
      html(order.orderCode + " · " + unassignedReason(run, order, t)) +
      "</li>",
  );
  return (
    "<!doctype html><html><head><meta charset='utf-8'><style>" +
    "@page{size:A4 landscape;margin:14mm}body{font:12px sans-serif;color:#202020;margin:14px}h1,h2{margin-bottom:6px}table{border-collapse:collapse;width:100%;margin-bottom:16px}th,td{border:1px solid #ddd;padding:5px;text-align:left}th{background:#f9ed55}thead{display:table-header-group}tr{break-inside:avoid}h2{break-after:avoid}" +
    "</style></head><body><strong>UP RENT</strong><h1>" +
    html(run.name ?? t("results")) +
    "</h1><p>" +
    html(
      date(run.createdAt) +
        " · " +
        km(run.totalDistanceKm) +
        " · " +
        run.completedOrderCount +
        "/" +
        run.inputOrderCount +
        " " +
        t("completedOrders"),
    ) +
    "</p>" +
    (start
      ? "<p>" +
        html(
          t("plannedStartSummary", {
            time: scheduleStart(start),
            zone: scheduleTimeZone,
          }),
        ) +
        "</p>"
      : "") +
    (warnings.length
      ? "<h2>" +
        html(t("unassignedCount", { countLabel: warnings.length })) +
        "</h2><ul>" +
        warnings.join("") +
        "</ul>"
      : "") +
    routes.join("") +
    "</body></html>"
  );
}

export async function shareOptimization(run: SavedRun) {
  const [print, sharing] = await Promise.all([
    import("expo-print"),
    import("expo-sharing"),
  ]);
  if (!(await sharing.isAvailableAsync()))
    throw new Error("sharing-unavailable");
  const file = await print.printToFileAsync({
    html: makeReport(run),
    width: 842,
    height: 595,
  });
  await sharing.shareAsync(file.uri, {
    mimeType: "application/pdf",
    UTI: "com.adobe.pdf",
  });
}
