import { vehicleColor } from "@/utils/vehicle-color";
import { vehiclesQuery } from "@/api/catalog";
import { useQuery } from "@tanstack/react-query";
import { routeColors } from "@up-rent/shared/vehicle-color";
import type { SavedRun } from "@up-rent/shared";
import { GOOGLE_ALGORITHM } from "@up-rent/shared";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ResultHeader } from "./result-header";
import { Alert, Collapse } from "antd";
import { trafficReport, scheduleStart } from "@/utils/format";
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
  const currentVehicles = useQuery(vehiclesQuery);
  const googleResponse =
    "googleResponse" in run ? run.googleResponse : undefined;
  const traffic = trafficReport(run);
  const googleColors =
    run.algorithm === GOOGLE_ALGORITHM &&
    run.input.locations.some((l) => l.isBase && l.latitude != null)
      ? routeColors(run.routes)
      : undefined;
  const orders = new Map(
    run.input.orders.map((order) => [order.code, order.machineCode]),
  );
  const vehicles = new Map(
    run.input.vehicles.map((vehicle) => [vehicle.code, vehicle]),
  );

  return (
    <>
      <ResultHeader run={run} preview={preview} />
      {traffic && (
        <div className="mb-5">
          <Alert
            showIcon
            type={traffic.warning ? "warning" : "info"}
            title={[t("trafficTitle"), startAt && scheduleStart(startAt)]
              .filter(Boolean)
              .join(" · ")}
            description={traffic.lines.map((line) => (
              <p key={line}>{line}</p>
            ))}
          />
        </div>
      )}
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
              drivers={run.diagnostics.driverAvailability?.find(
                ({ vehicleCode }) => vehicleCode === route.vehicleCode,
              )}
              locations={run.input.locations}
              vehicle={vehicles.get(route.vehicleCode)}
              photoVehicle={currentVehicles.data?.find(
                ({ code }) => code === route.vehicleCode,
              )}
              orders={orders}
              selected={selected}
              onSelect={setSelected}
              color={
                googleColors?.get(route.vehicleCode) ?? vehicleColor(index)
              }
              startAt={startAt}
            />
          ))}
        </section>
      </div>

      {run.algorithm !== GOOGLE_ALGORITHM && <SearchDiagnostics run={run} />}
      {preview && googleResponse !== undefined && (
        <Collapse
          size="small"
          items={[
            {
              key: "google-response",
              label: t("googleResponse"),
              children: <GoogleResponse body={googleResponse} />,
            },
          ]}
        />
      )}
    </>
  );
}

function GoogleResponse({ body }: { body: unknown }) {
  const { t } = useTranslation();
  return (
    <pre
      aria-label={t("googleResponse")}
      className="max-h-96 overflow-auto rounded-md bg-background p-3 text-xs"
      tabIndex={0}
    >
      {JSON.stringify(body, null, 2)}
    </pre>
  );
}
