import { useId } from "react";
import type { Location, PlannedRoute } from "@up-rent/shared";
import { km } from "@/lib/format";

const palette = ["#2154ce", "#0b7667", "#8b4ab6", "#a94b22"];
const routeColor = (index: number) => palette[index % palette.length];

interface Point {
  x: number;
  y: number;
}
interface Leg {
  start: Point;
  end: Point;
  from: string;
  to: string;
  vehicle: string;
  routeIndex: number;
  sequence: number;
  distance: number;
}

function gridSteps(min: number, max: number, step: number) {
  const first = Math.ceil(min / step);
  return Array.from(
    { length: Math.max(0, Math.floor(max / step) - first + 1) },
    (_, i) => (first + i) * step,
  );
}

export function RoutePlot({
  locations,
  routes = [],
  selected,
  onSelect,
}: {
  locations: Location[];
  routes?: PlannedRoute[];
  selected?: string;
  onSelect?: (code: string) => void;
}) {
  const id = useId();
  const width = 624;
  const height = 326;
  const inset = 36;
  const minX = Math.min(0, ...locations.map(({ xKm }) => xKm));
  const maxX = Math.max(0, ...locations.map(({ xKm }) => xKm));
  const minY = Math.min(0, ...locations.map(({ yKm }) => yKm));
  const maxY = Math.max(0, ...locations.map(({ yKm }) => yKm));
  const scale = Math.min(
    (width - inset * 2) / Math.max(1, maxX - minX),
    (height - inset * 2) / Math.max(1, maxY - minY),
  );
  const centerX = (maxX + minX) / 2;
  const centerY = (maxY + minY) / 2;
  const plot = (x: number, y: number): Point => ({
    x: width / 2 + (x - centerX) * scale,
    y: height / 2 - (y - centerY) * scale,
  });
  const left = centerX - width / (2 * scale);
  const right = centerX + width / (2 * scale);
  const bottom = centerY - height / (2 * scale);
  const top = centerY + height / (2 * scale);
  const gridTarget = Math.max((right - left) / 10, (top - bottom) / 7, 1);
  const magnitude = 10 ** Math.floor(Math.log10(gridTarget));
  const step =
    ([1, 2, 5, 10].find((factor) => factor * magnitude >= gridTarget) ?? 10) *
    magnitude;
  const points = new Map(
    locations.map(({ code, xKm, yKm }) => [code, plot(xKm, yKm)]),
  );
  const groups = new Map<string, Leg[]>();
  for (const [routeIndex, route] of routes.entries()) {
    for (const [index, stop] of route.stops.entries()) {
      const from = route.stops[index - 1]?.locationCode;
      const to = stop.locationCode;
      if (from === undefined || from === to) continue;
      const start = points.get(from);
      const end = points.get(to);
      if (!start || !end || (start.x === end.x && start.y === end.y)) continue;
      const key = JSON.stringify([from, to].sort());
      const leg = {
        start,
        end,
        from,
        to,
        vehicle: route.vehicleCode,
        routeIndex,
        sequence: stop.sequence,
        distance: stop.distanceFromPreviousKm,
      };
      const existing = groups.get(key);
      if (existing) existing.push(leg);
      else groups.set(key, [leg]);
    }
  }

  return (
    <div className="space-y-3">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="block h-auto w-full rounded-lg border bg-[#f8faff]"
        role={onSelect ? "group" : "img"}
        aria-labelledby={`${id}-title`}
      >
        <title id={`${id}-title`}>
          {routes.length
            ? "Kartezijev prikaz ruta vozila"
            : "Kartezijev prikaz lokacija"}
        </title>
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
              <path d="M0 0 8 4 0 8 2 4Z" fill={routeColor(index)} />
            </marker>
          ))}
        </defs>
        {gridSteps(left, right, step).map((x) => {
          const position = plot(x, 0).x;
          return (
            <g key={x}>
              <line
                x1={position}
                x2={position}
                y1="0"
                y2={height}
                stroke={x === 0 ? "#a8bad0" : "#e3eaf4"}
              />
              <text
                x={position + 4}
                y={height - 9}
                fill="#52647b"
                fontSize="12"
              >
                {x}
              </text>
            </g>
          );
        })}
        {gridSteps(bottom, top, step).map((y) => {
          const position = plot(0, y).y;
          return (
            <g key={y}>
              <line
                y1={position}
                y2={position}
                x1="0"
                x2={width}
                stroke={y === 0 ? "#a8bad0" : "#e3eaf4"}
              />
              <text x="7" y={position - 4} fill="#52647b" fontSize="12">
                {y}
              </text>
            </g>
          );
        })}
        <text
          x={width - 7}
          y={height - 9}
          textAnchor="end"
          fill="#52647b"
          fontSize="12"
        >
          X (km)
        </text>
        <text x="7" y="14" fill="#52647b" fontSize="12">
          Y (km)
        </text>
        {Array.from(groups.values()).flatMap((legs) =>
          legs.map((leg, index) => {
            const dx = leg.end.x - leg.start.x;
            const dy = leg.end.y - leg.start.y;
            const length = Math.hypot(dx, dy);
            const shift =
              (index - (legs.length - 1) / 2) *
              Math.min(9, 36 / legs.length) *
              (leg.from < leg.to ? 1 : -1);
            const middleX =
              (leg.start.x + leg.end.x) / 2 - (dy / length) * shift;
            const middleY =
              (leg.start.y + leg.end.y) / 2 + (dx / length) * shift;
            return (
              <path
                key={`${leg.vehicle}-${leg.sequence}`}
                d={`M ${leg.start.x},${leg.start.y} L ${middleX},${middleY} L ${leg.end.x},${leg.end.y}`}
                fill="none"
                stroke={routeColor(leg.routeIndex)}
                strokeWidth="2.4"
                opacity="0.84"
                strokeLinecap="round"
                strokeDasharray={leg.routeIndex % 2 ? "6 4" : undefined}
                markerMid={`url(#${id}-arrow-${leg.routeIndex})`}
              >
                <title>{`Vozilo ${leg.vehicle}, dionica ${leg.sequence - 1}: ${leg.from} — ${leg.to}, ${km(leg.distance)}`}</title>
              </path>
            );
          }),
        )}
        {locations.map((location) => {
          const { x, y } = points.get(location.code)!;
          return (
            <g
              key={location.code}
              transform={`translate(${x} ${y})`}
              className={onSelect ? "cursor-pointer outline-ring" : undefined}
              role={onSelect ? "button" : undefined}
              tabIndex={onSelect ? 0 : undefined}
              aria-pressed={onSelect ? selected === location.code : undefined}
              aria-label={
                onSelect ? `Stajanja na lokaciji ${location.code}` : undefined
              }
              onClick={onSelect ? () => onSelect(location.code) : undefined}
              onKeyDown={
                onSelect
                  ? (event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        onSelect(location.code);
                      }
                    }
                  : undefined
              }
            >
              <title>{`${location.code} · ${location.name} (${location.xKm}, ${location.yKm}) km`}</title>
              <circle r="15" fill="transparent" />
              {selected === location.code && (
                <circle r="11" fill="#d4e1ff" stroke="#2154ce" />
              )}
              {location.isBase ? (
                <rect
                  x="-6"
                  y="-6"
                  width="12"
                  height="12"
                  rx="2"
                  fill="#15253c"
                  stroke="white"
                  strokeWidth="2"
                />
              ) : (
                <circle r="4.5" fill="white" stroke="#456082" strokeWidth="2" />
              )}
              <text
                x="9"
                y="-6"
                fontWeight="700"
                fontSize="13"
                fill="#15253c"
                stroke="#f8faff"
                strokeWidth="3"
                paintOrder="stroke"
              >
                {location.code}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
        <span className="flex items-center gap-2">
          <span className="size-2.5 rounded-[2px] bg-foreground" /> Baza
        </span>
        {routes.map((route, index) => (
          <span className="flex items-center gap-2" key={route.vehicleCode}>
            <svg viewBox="0 0 24 8" width="24" height="8" aria-hidden>
              <path
                d="M0 4H24"
                stroke={routeColor(index)}
                strokeWidth="3"
                strokeDasharray={index % 2 ? "6 4" : undefined}
              />
            </svg>
            Kamion {route.vehicleCode}
          </span>
        ))}
      </div>
    </div>
  );
}
