import type { Location, RouteStop } from "./index.js";

export function googleDirectionsLinks(
  stops: readonly Pick<RouteStop, "locationCode">[],
  locations: readonly Pick<Location, "code" | "latitude" | "longitude">[],
  target: "app" | "browser",
): string[] {
  const byCode = new Map(
    locations.map((location) => [location.code, location]),
  );
  const points: string[] = [];
  for (const stop of stops) {
    const location = byCode.get(stop.locationCode);
    if (location?.latitude == null || location.longitude == null) return [];
    points.push(`${location.latitude},${location.longitude}`);
  }
  if (new Set(points).size < 2) return [];

  // Each subsequent part starts at the previous part's destination.
  const legsPerPart = target === "app" ? 10 : 4;
  const links: string[] = [];
  for (let start = 0; start < points.length - 1; start += legsPerPart) {
    const part = points.slice(start, start + legsPerPart + 1);
    const params = new URLSearchParams({
      api: "1",
      origin: part[0],
      destination: part[part.length - 1],
      travelmode: "driving",
      dir_action: "navigate",
    });
    if (part.length > 2) params.set("waypoints", part.slice(1, -1).join("|"));
    links.push("https://www.google.com/maps/dir/?" + params.toString());
  }
  return links;
}
