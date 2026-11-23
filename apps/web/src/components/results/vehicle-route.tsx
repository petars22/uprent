import { count, duration, kg, km, vehicleName } from "@/utils/format";
import type { PlannedRoute, Vehicle } from "@up-rent/shared";
import { Card, Descriptions } from "antd";
import { Truck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { RouteStopsTable } from "./route-stops-table";

export function VehicleRoute({
  route,
  vehicle,
  orders,
  selected,
  onSelect,
  color,
  startAt,
}: {
  route: PlannedRoute;
  vehicle?: Vehicle;
  orders: Map<string, string>;
  selected?: string;
  onSelect: (code: string) => void;
  color: string;
  startAt: string | null;
}) {
  const { t } = useTranslation();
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
          <Truck aria-hidden className="size-5" style={{ color }} />
          {name}
        </h2>
      }
    >
      <div className="mb-3 space-y-1 text-muted-foreground">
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
