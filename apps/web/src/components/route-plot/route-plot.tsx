import { useRoutePlotViewport } from "@/hooks/use-route-plot-viewport";
import { height, width } from "@/utils/route-plot";
import { type Location, type PlannedRoute } from "@up-rent/shared";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { LocationMarker } from "./location-marker";
import { PlotGrid } from "./plot-grid";
import { PlotLegend } from "./plot-legend";
import { PlotLegs } from "./plot-legs";
import { ZoomControls } from "./zoom-controls";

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
  const { t } = useTranslation();
  const id = useId();
  const base = locations.find(({ isBase }) => isBase);

  const {
    zoom,
    zoomed,
    plot,
    left,
    right,
    bottom,
    top,
    changeZoom,
    reset,
    startDrag,
    moveDrag,
    stopDrag,
    panWithKeyboard,
  } = useRoutePlotViewport(locations, selected, base);
  const points = new Map(
    locations.map(({ code, xKm, yKm }) => [code, plot(xKm, yKm)]),
  );

  return (
    <div className="space-y-3">
      <ZoomControls zoom={zoom} changeZoom={changeZoom} reset={reset} />
      <p id={`${id}-pan-help`} className="sr-only">
        {t("panHelp")}
      </p>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className={`block h-auto w-full overflow-hidden rounded-lg border bg-inset ${zoomed ? "touch-none cursor-grab active:cursor-grabbing" : ""}`}
        role="group"
        aria-labelledby={`${id}-title`}
        aria-describedby={zoomed ? `${id}-pan-help` : undefined}
        tabIndex={zoomed ? 0 : undefined}
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onLostPointerCapture={stopDrag}
        onKeyDown={panWithKeyboard}
      >
        <title id={`${id}-title`}>
          {routes.length ? t("routePlot") : t("locationPlot")}
        </title>

        <PlotGrid
          plot={plot}
          left={left}
          right={right}
          bottom={bottom}
          top={top}
        />
        <PlotLegs id={id} routes={routes} points={points} />
        {locations.map((location) => {
          const position = points.get(location.code)!;
          const { x, y } = position;
          if (zoomed && (x < 0 || x > width || y < 0 || y > height))
            return null;
          return (
            <LocationMarker
              key={location.code}
              location={location}
              locations={locations}
              base={base}
              position={position}
              selected={selected === location.code}
              onSelect={onSelect}
            />
          );
        })}
      </svg>
      <PlotLegend routes={routes} />
    </div>
  );
}
