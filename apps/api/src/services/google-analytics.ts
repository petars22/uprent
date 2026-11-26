import {
  GOOGLE_APP_SHIPMENT_LIMIT,
  type GoogleAnalytics,
} from "@up-rent/shared";
import type { GoogleUsageSnapshot } from "../repositories/planning.js";

const billingDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Los_Angeles",
  year: "numeric",
  month: "2-digit",
});
export function googleBillingMonth(at = new Date()) {
  const parts = billingDate.formatToParts(at);
  return `${parts.find(({ type }) => type === "year")?.value}-${parts.find(({ type }) => type === "month")?.value}`;
}

export function summarizeGoogleUsage(
  month: string,
  data: GoogleUsageSnapshot,
): GoogleAnalytics {
  const rates = {
    single: {
      sku: "single" as const,
      freeShipments: 5000,
      centsPerShipment: 1,
      trackedUnits: 0,
    },
    fleet: {
      sku: "fleet" as const,
      freeShipments: 1000,
      centsPerShipment: 3,
      trackedUnits: 0,
    },
  };
  let estimatedCostCents = 0;
  const requests = data.requests.map((request) => {
    const rate = request.vehicleCount === 1 ? rates.single : rates.fleet;
    const units =
      request.outcome === "COMPLETED"
        ? request.estimatedUnits
        : request.outcome === "REJECTED"
          ? 0
          : null;
    if (units === null)
      return { ...request, estimatedCostCents: null, afterFreeCents: null };
    const before = Math.max(0, rate.trackedUnits - rate.freeShipments);
    rate.trackedUnits += units;
    const cost =
      (Math.max(0, rate.trackedUnits - rate.freeShipments) - before) *
      rate.centsPerShipment;
    estimatedCostCents += cost;
    return {
      ...request,
      estimatedCostCents: cost,
      afterFreeCents: units * rate.centsPerShipment,
    };
  });
  const trackedReservations = requests.reduce(
    (total, request) => total + request.shipmentCount,
    0,
  );
  return {
    month,
    months: [...new Set([googleBillingMonth(), month, ...data.months])]
      .sort()
      .reverse(),
    appLimit: GOOGLE_APP_SHIPMENT_LIMIT,
    reservedShipments: data.reservedShipments,
    untrackedShipments: Math.max(
      0,
      data.reservedShipments - trackedReservations,
    ),
    estimatedCostCents,
    rates: Object.values(rates),
    requests: requests.reverse(),
  };
}
