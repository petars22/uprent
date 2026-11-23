import { vehicleColor } from "@/utils/vehicle-color";
import type { SavedRun } from "@up-rent/shared";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ResultHeader } from "./result-header";
import { ResultRouteMap } from "./result-route-map";
import { ResultSummary } from "./result-summary";
import { SearchDiagnostics } from "./search-diagnostics";
import { UnassignedOrders } from "./unassigned-orders";
import { VehicleRoute } from "./vehicle-route";

export function RunResult({
  run,
  preview,
}: {
  run: SavedRun;
  preview: boolean;
}) {
  const { t } = useTranslation();
  const [selected, setSelected] = useState(
    () => run.input.locations.find(({ isBase }) => isBase)?.code,
  );
  const startAt = run.plannedStartAt ?? null;
  const orders = new Map(
    run.input.orders.map((order) => [order.code, order.machineCode]),
  );
  const vehicles = new Map(
    run.input.vehicles.map((vehicle) => [vehicle.code, vehicle]),
  );

  return (
    <>
      <ResultHeader run={run} preview={preview} />
      <ResultSummary run={run} />
      <UnassignedOrders run={run} />
      <div className="grid min-w-0 gap-6">
        <ResultRouteMap
          run={run}
          selected={selected}
          onSelect={setSelected}
          vehicles={vehicles}
          orders={orders}
          startAt={startAt}
        />
        <section aria-label={t("vehicleRoutes")} className="grid min-w-0 gap-6">
          {run.routes.map((route, index) => (
            <VehicleRoute
              key={route.vehicleCode}
              route={route}
              vehicle={vehicles.get(route.vehicleCode)}
              orders={orders}
              selected={selected}
              onSelect={setSelected}
              color={vehicleColor(index)}
              startAt={startAt}
            />
          ))}
        </section>
      </div>

      <SearchDiagnostics run={run} />
    </>
  );
}
