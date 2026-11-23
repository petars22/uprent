import { RoutePlot } from "@/components/route-plot/route-plot";
import type { SavedRun, Vehicle } from "@up-rent/shared";
import { Card } from "antd";
import { useTranslation } from "react-i18next";
import { LocationDetail } from "./location-detail";

export function ResultRouteMap({
  run,
  selected,
  onSelect,
  vehicles,
  orders,
  startAt,
}: {
  run: SavedRun;
  selected?: string;
  onSelect: (code: string) => void;
  vehicles: Map<string, Vehicle>;
  orders: Map<string, string>;
  startAt: string | null;
}) {
  const { t } = useTranslation();
  const base = run.input.locations.find((location) => location.isBase);
  const selectedLocation = run.input.locations.find(
    (location) => location.code === selected,
  );
  return (
    <Card className="min-w-0" title={<h2>{t("routeMap")}</h2>}>
      <p className="mb-3 text-muted-foreground">{t("routeMapHelp")}</p>
      <div className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)]">
        <RoutePlot
          locations={run.input.locations}
          routes={run.routes}
          selected={selected}
          onSelect={onSelect}
        />
        {selectedLocation && (
          <LocationDetail
            location={selectedLocation}
            base={base}
            routes={run.routes}
            rules={run.input.rules}
            vehicles={vehicles}
            orders={orders}
            startAt={startAt}
          />
        )}
      </div>
    </Card>
  );
}
