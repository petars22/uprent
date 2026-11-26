import { km, locationName, vehicleName } from "@/utils/format";
import type {
  Location,
  PlannedRoute,
  PlanningInput,
  Vehicle,
} from "@up-rent/shared";
import { distanceTenths } from "@up-rent/shared";
import { Listy } from "antd";
import { MapPin } from "lucide-react";
import { useTranslation } from "react-i18next";
import { LocationVisit } from "./location-visit";

export function LocationDetail({
  geographic,
  location,
  base,
  routes,
  rules,
  vehicles,
  orders,
  startAt,
}: {
  geographic?: boolean;
  location: Location;
  base?: Location;
  routes: PlannedRoute[];
  rules: PlanningInput["rules"];
  vehicles: Map<string, Vehicle>;
  orders: Map<string, string>;
  startAt: string | null;
}) {
  const { t } = useTranslation();
  const visitsByVehicle = routes
    .map((route) => ({
      route,
      stops: route.stops.filter((stop) => stop.locationCode === location.code),
    }))
    .filter(({ stops }) => stops.length > 0);
  return (
    <div aria-live="polite" className="rounded-lg border bg-inset p-4 text-sm">
      <h3 className="flex items-center gap-2 text-base font-semibold">
        <MapPin aria-hidden className="size-4 text-emphasis" /> {location.code}{" "}
        · {locationName(location)}
      </h3>
      <p className="mt-1 text-muted-foreground">
        {geographic
          ? `GPS ${location.latitude}, ${location.longitude}`
          : `X ${km(location.xKm)} · Y ${km(location.yKm)}`}
      </p>
      {base && !geographic && (
        <p className="mt-1 text-muted-foreground">
          {t("depotDistance", { code: base.code })}{" "}
          <strong className="text-foreground">
            {km(distanceTenths(location, base) / 10)}
          </strong>
        </p>
      )}
      {visitsByVehicle.length ? (
        <Listy
          className="mt-3"
          items={visitsByVehicle}
          rowKey={({ route }) => route.vehicleCode}
          rowHoverable={false}
          styles={{ item: { paddingInline: 0 } }}
          itemRender={({ route, stops }) => {
            const vehicle = vehicles.get(route.vehicleCode);
            const isBaseOnRoute = location.isBase && route.stops.length > 1;
            return (
              <>
                <p className="font-medium">
                  {t("visitTitle", {
                    vehicle: vehicle ? vehicleName(vehicle) : route.vehicleCode,
                    code: location.code,
                  })}
                </p>
                <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-3">
                  {stops.map((stop) => (
                    <LocationVisit
                      key={stop.sequence}
                      stop={stop}
                      route={route}
                      rules={rules}
                      isBaseOnRoute={isBaseOnRoute}
                      orders={orders}
                      startAt={startAt}
                    />
                  ))}
                </ul>
              </>
            );
          }}
        />
      ) : (
        <p className="mt-3 text-muted-foreground">{t("noStops")}</p>
      )}
    </div>
  );
}
