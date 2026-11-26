import { describe, expect, it } from "vitest";
import { googleDirectionsLinks } from "./google-directions.js";

const locations = Array.from({ length: 12 }, (_, index) => ({
  code: `L${index}`,
  latitude: 45,
  longitude: 16 + index / 100,
}));

function decode(link: string) {
  const params = new URL(link).searchParams;
  return [
    params.get("origin"),
    ...(params.get("waypoints")?.split("|") ?? []),
    params.get("destination"),
  ];
}

describe("Google Maps directions links", () => {
  it.each([
    ["app", 9],
    ["browser", 3],
  ] as const)(
    "preserves every stop in order across %s links",
    (target, limit) => {
      const route = [...locations, locations[0]];
      const links = googleDirectionsLinks(
        route.map(({ code }) => ({ locationCode: code })),
        locations,
        target,
      );
      expect(links.length).toBeGreaterThan(1);
      const decoded = links.map(decode);
      for (let index = 0; index < decoded.length; index++) {
        expect(decoded[index].length - 2).toBeLessThanOrEqual(limit);
        if (index > 0)
          expect(decoded[index][0]).toBe(decoded[index - 1].at(-1));
      }
      expect(
        decoded.flatMap((part, index) => (index === 0 ? part : part.slice(1))),
      ).toEqual(
        route.map(({ latitude, longitude }) => `${latitude},${longitude}`),
      );
    },
  );

  it("fits nine intermediate stops and the return to base into one app link", () => {
    const route = [...locations.slice(0, 10), locations[0]];
    const links = googleDirectionsLinks(
      route.map(({ code }) => ({ locationCode: code })),
      locations,
      "app",
    );
    expect(links).toHaveLength(1);
    expect(decode(links[0])).toHaveLength(11);
  });

  it("omits links for idle routes and routes with missing coordinates", () => {
    const base = { locationCode: "L0" };
    expect(googleDirectionsLinks([base], locations, "app")).toEqual([]);
    expect(
      googleDirectionsLinks(
        [base, { locationCode: "unknown" }, base],
        locations,
        "app",
      ),
    ).toEqual([]);
  });
});
