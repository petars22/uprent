import { count, km } from "@/utils/format";
import { groupRouteLegs, type Point } from "@/utils/route-plot";
import { vehicleColor } from "@/utils/vehicle-color";
import { type PlannedRoute } from "@up-rent/shared";
import { useTranslation } from "react-i18next";

export function PlotLegs({
  id,
  routes,
  points,
}: {
  id: string;
  routes: PlannedRoute[];
  points: ReadonlyMap<string, Point>;
}) {
  const { t } = useTranslation();
  const groups = groupRouteLegs(routes, points);
  return (
    <>
      <defs>
        {routes.map((route, index) => (
          <marker
            key={route.vehicleCode}
            id={`${id}-arrow-${index}`}
            viewBox="0 0 8 8"
            refX="4"
            refY="4"
            markerWidth="4.5"
            markerHeight="4.5"
            orient="auto"
          >
            <path d="M0 0 8 4 0 8 2 4Z" fill={vehicleColor(index)} />
          </marker>
        ))}
      </defs>
      {Array.from(groups.values()).flatMap((legs) =>
        legs.map((leg, index) => {
          const dx = leg.end.x - leg.start.x;
          const dy = leg.end.y - leg.start.y;
          const length = Math.hypot(dx, dy);
          const shift =
            (index - (legs.length - 1) / 2) *
            Math.min(9, 36 / legs.length) *
            (leg.from < leg.to ? 1 : -1);
          const middleX = (leg.start.x + leg.end.x) / 2 - (dy / length) * shift;
          const middleY = (leg.start.y + leg.end.y) / 2 + (dx / length) * shift;
          return (
            <path
              key={`${leg.vehicle}-${leg.sequence}`}
              d={`M ${leg.start.x},${leg.start.y} L ${middleX},${middleY} L ${leg.end.x},${leg.end.y}`}
              fill="none"
              stroke={vehicleColor(leg.routeIndex)}
              strokeWidth="2.4"
              opacity="0.84"
              strokeLinecap="round"
              strokeDasharray={leg.routeIndex % 2 ? "6 4" : undefined}
              markerMid={`url(#${id}-arrow-${leg.routeIndex})`}
            >
              <title>
                {t("legTooltip", {
                  vehicle: leg.vehicle,
                  number: count(leg.sequence - 1),
                  from: leg.from,
                  to: leg.to,
                  distance: km(leg.distance),
                })}
              </title>
            </path>
          );
        }),
      )}
    </>
  );
}
