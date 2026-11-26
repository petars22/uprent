import { count, duration, kg, km, vehicleName } from "@/utils/format";
import type {
  Diagnostics,
  Location,
  PlannedRoute,
  Vehicle,
} from "@up-rent/shared";
import { googleDirectionsLinks } from "@up-rent/shared/google-directions";
import { Alert, Button, Card, Descriptions, Space } from "antd";
import { ExternalLink, Truck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { RouteStopsTable } from "./route-stops-table";
import { VehicleThumbnail } from "../catalog/vehicle-photo";

export function VehicleRoute({
  route,
  drivers,
  vehicle,
  photoVehicle = vehicle,
  orders,
  selected,
  onSelect,
  color,
  startAt,
  locations,
}: {
  route: PlannedRoute;
  drivers?: NonNullable<Diagnostics["driverAvailability"]>[number];
  vehicle?: Vehicle;
  photoVehicle?: Vehicle;
  orders: Map<string, string>;
  selected?: string;
  onSelect: (code: string) => void;
  color: string;
  startAt: string | null;
  locations: Location[];
}) {
  const { t } = useTranslation();
  const links = googleDirectionsLinks(route.stops, locations, "browser");
  const name = vehicle ? vehicleName(vehicle) : route.vehicleCode;
  const quantities = [
    [t("distance"), km(route.totalDistanceKm)],
    [t("driving"), duration(route.drivingMinutes)],
    [t("handling"), duration(route.serviceMinutes)],
    [t("workingTime"), duration(route.elapsedMinutes)],
    [t("completedOrders"), count(route.completedOrderCount)],
  ];
  return (
    <Card
      className="min-w-0"
      title={
        <h2 className="flex items-center gap-2.5">
          {photoVehicle && <VehicleThumbnail vehicle={photoVehicle} />}
          {name}
          <Truck aria-hidden className="size-5 shrink-0" style={{ color }} />
        </h2>
      }
    >
      <div className="mb-3 space-y-1 text-muted-foreground">
        {vehicle?.heightM != null && (
          <p>{t("vehicleHeight", { value: count(vehicle.heightM) })}</p>
        )}
        {vehicle && (
          <p>
            {t("vehicleCapacity", {
              payload: kg(vehicle.maxPayloadKg),
              machines: count(vehicle.maxMachineCount),
            })}
          </p>
        )}
        {!route.completedOrderCount && <p>{t("staysAtBase")}</p>}
      </div>
      {drivers && (
        <div className="mb-3">
          {drivers.selected && (
            <p>{t("selectedRouteDriver", { name: drivers.selected.name })}</p>
          )}
          {!!drivers.alternatives.length && (
            <p>
              {t(
                drivers.selected
                  ? "routeDriverAlternatives"
                  : "availableRouteDrivers",
                {
                  names: drivers.alternatives
                    .map(({ name }) => name)
                    .join(", "),
                },
              )}
            </p>
          )}
          {!drivers.selected && !drivers.alternatives.length && (
            <Alert
              type="warning"
              showIcon
              title={t(
                drivers.driversOnOtherRoutes
                  ? "driversOnOtherRoutes"
                  : drivers.assignedCount
                    ? "noAvailableRouteDriver"
                    : "noAssignedDriver",
              )}
            />
          )}
        </div>
      )}
      {links.length > 0 && (
        <Space wrap className="mb-3">
          {links.map((href, index) => (
            <Button
              key={index}
              size="small"
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              icon={<ExternalLink className="size-3.5" aria-hidden />}
            >
              {t(
                links.length === 1
                  ? "openRouteInGoogleMaps"
                  : "openRoutePartInGoogleMaps",
                {
                  part: index + 1,
                  total: links.length,
                },
              )}
            </Button>
          ))}
        </Space>
      )}
      <Descriptions
        bordered
        size="small"
        layout="vertical"
        style={{ marginBottom: 16 }}
        column={{ xs: 2, sm: 3, lg: 5 }}
        items={quantities.map(([label, value]) => ({
          key: label,
          label,
          children: value,
        }))}
      />
      <RouteStopsTable
        route={route}
        name={name}
        orders={orders}
        selected={selected}
        onSelect={onSelect}
        startAt={startAt}
      />
    </Card>
  );
}
