import type { Location, PlannedRoute, TransportOrder } from "./index.js";
import { routeColors } from "./vehicle-color";
export interface GeoPoint {
  lat: number;
  lng: number;
}
export interface RoadMapData {
  mode: "plan" | "pick";
  points: (GeoPoint & { code: string; name: string; base?: boolean })[];
  routes: { code: string; color: string; stops: string[]; line?: string }[];
}
export function roadMapData(
  locations: Location[],
  routes: PlannedRoute[] = [],
  orders?: TransportOrder[],
): RoadMapData {
  const used =
    orders &&
    new Set(
      orders.flatMap((o) => [o.pickupLocationCode, o.deliveryLocationCode]),
    );
  if (used) locations = locations.filter((l) => l.isBase || used.has(l.code));
  const colors = routeColors(routes);
  return {
    mode: "plan",
    points: locations.flatMap((l) =>
      l.latitude != null && l.longitude != null
        ? [
            {
              lat: l.latitude,
              lng: l.longitude,
              code: l.code,
              name: l.name,
              base: l.isBase,
            },
          ]
        : [],
    ),
    routes: routes
      .filter((r) => r.completedOrderCount > 0)
      .map((r) => ({
        code: r.vehicleCode,
        color: colors.get(r.vehicleCode)!,
        line: r.roadPolyline,
        stops: r.stops.map((s) => s.locationCode),
      })),
  };
}
export function pickerData(
  lat?: number | null,
  lng?: number | null,
): RoadMapData {
  return {
    mode: "pick",
    points:
      lat != null && lng != null && Number.isFinite(lat) && Number.isFinite(lng)
        ? [{ lat, lng, code: "", name: "" }]
        : [],
    routes: [],
  };
}
export type RoadMapEvent =
  { type: "pick"; lat: number; lng: number } | { type: "select"; code: string };
