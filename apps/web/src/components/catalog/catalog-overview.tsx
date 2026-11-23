import { Metric } from "@/components/metric";
import { RoutePlot } from "@/components/route-plot/route-plot";
import { count } from "@/utils/format";
import type { Location, Machine, OrderDetails, Vehicle } from "@up-rent/shared";
import { Card, Tabs } from "antd";
import { Boxes, ClipboardList, MapPin, Truck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { LocationsTable } from "./locations-table";
import { MachinesTable } from "./machines-table";
import { OrdersTable } from "./orders-table";
import { VehicleCapacities } from "./vehicle-capacities";
type CatalogData = {
  vehicles: Vehicle[];
  machines: Machine[];
  locations: Location[];
  orders: OrderDetails[];
};

export function CatalogOverview({
  vehicles,
  machines,
  locations,
  orders,
}: CatalogData) {
  const { t } = useTranslation();
  return (
    <>
      <section
        aria-label={t("inputsSummary")}
        className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4"
      >
        <Metric
          label={t("transportOrders")}
          value={count(orders.length)}
          icon={ClipboardList}
        />
        <Metric
          label={t("vehicles")}
          value={count(vehicles.length)}
          icon={Truck}
        />
        <Metric
          label={t("machines")}
          value={count(machines.length)}
          icon={Boxes}
        />
        <Metric
          label={t("locations")}
          value={count(locations.length)}
          icon={MapPin}
        />
      </section>
      <div className="grid min-w-0 items-start gap-5 xl:grid-cols-[minmax(0,1.32fr)_minmax(0,1fr)]">
        <Card className="min-w-0" title={<h2>{t("inputData")}</h2>}>
          <Tabs
            defaultActiveKey="orders"
            items={[
              {
                key: "orders",
                label: t("orders"),
                children: (
                  <OrdersTable
                    orders={orders}
                    machines={machines}
                    locations={locations}
                  />
                ),
              },
              {
                key: "machines",
                label: t("machines"),
                children: <MachinesTable machines={machines} />,
              },
              {
                key: "locations",
                label: t("locations"),
                children: <LocationsTable locations={locations} />,
              },
            ]}
          />
        </Card>
        <div className="grid min-w-0 gap-5">
          <Card title={<h2>{t("locationLayout")}</h2>}>
            <p className="mb-3 text-muted-foreground">
              {t("cartesianCoordinates")}
            </p>
            <RoutePlot locations={locations} />
          </Card>
          <VehicleCapacities vehicles={vehicles} />
        </div>
      </div>
    </>
  );
}
