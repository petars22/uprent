import {
  count,
  date,
  duration,
  km,
  scheduleStart,
  scheduleTimeZone,
} from "@/utils/format";
import { unassignedOrderReason } from "@/utils/unassigned-order-reason";
import type { SavedRun } from "@up-rent/shared";
import type { TFunction } from "i18next";
import type { Content, TDocumentDefinitions } from "pdfmake/interfaces";
import { routeTable } from "./route-table";

export function optimizationReport(
  run: SavedRun,
  preview: boolean,
  t: TFunction,
): TDocumentDefinitions {
  const title = run.name || t("results");
  const summary = [
    [t("totalDistance"), km(run.totalDistanceKm)],
    [
      t("completedOrders"),
      `${count(run.completedOrderCount)} / ${count(run.inputOrderCount)}`,
    ],
    [
      t("totalDriving"),
      duration(
        run.routes.reduce((total, route) => total + route.drivingMinutes, 0),
      ),
    ],
    [
      t("totalHandling"),
      duration(
        run.routes.reduce((total, route) => total + route.serviceMinutes, 0),
      ),
    ],
  ];
  const content: Content[] = [
    { text: "UP RENT", fontSize: 12, bold: true, margin: [0, 0, 0, 6] },
    {
      canvas: [{ type: "rect", x: 0, y: 0, w: 48, h: 3, color: "#e9df00" }],
      margin: [0, 0, 0, 9],
    },
    { text: title, fontSize: 24, bold: true, margin: [0, 0, 0, 5] },
    {
      text: `${t(preview ? "unsavedPreview" : "savedPlan")} · ${t(run.status === "COMPLETE" ? "completePlan" : "partialPlan")} · ${date(run.createdAt)}`,
      color: "#545454",
    },
  ];
  if (run.plannedStartAt) {
    content.push({
      text: t("plannedStartSummary", {
        time: scheduleStart(run.plannedStartAt),
        zone: scheduleTimeZone,
      }),
      color: "#545454",
      margin: [0, 3, 0, 0],
    });
  }
  content.push({
    columnGap: 12,
    margin: [0, 15, 0, 8],
    columns: summary.map(([label, value]) => ({
      width: "*",
      stack: [
        { text: label, color: "#545454", fontSize: 9 },
        { text: value, bold: true, fontSize: 15, margin: [0, 3, 0, 0] },
      ],
    })),
  });
  if (run.unassignedOrders.length) {
    content.push({
      stack: [
        {
          text: t("unassignedCount", {
            countLabel: count(run.unassignedOrders.length),
          }),
          bold: true,
          color: "#735000",
          margin: [0, 0, 0, 4],
        },
        {
          ul: run.unassignedOrders.map((order) => ({
            text: [
              { text: `${order.orderCode} · `, bold: true },
              unassignedOrderReason(order, run.input, t),
            ],
          })),
        },
      ],
      margin: [0, 6, 0, 6],
    });
  }
  content.push(
    ...run.routes.map((route) =>
      routeTable(route, run.input, run.plannedStartAt, t),
    ),
  );

  return {
    info: { title, author: "UP RENT", subject: t("results") },
    pageSize: "A4",
    pageOrientation: "landscape",
    pageMargins: [36, 32, 36, 38],
    defaultStyle: { fontSize: 10, color: "#262626" },
    footer: (page, pages) => ({
      text: t("pdfPage", { page, pages }),
      alignment: "right",
      color: "#545454",
      fontSize: 9,
      margin: [36, 10, 36, 0],
    }),
    content,
  };
}
