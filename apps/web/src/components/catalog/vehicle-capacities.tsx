import { EmptyState } from "@/components/feedback";
import { count, kg, vehicleName } from "@/utils/format";
import { vehicleColor } from "@/utils/vehicle-color";
import type { Vehicle } from "@up-rent/shared";
import { Card, Listy, Space, Tag } from "antd";
import { Truck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { DeleteCatalogRecord } from "./delete-catalog-record";
import { VehicleEditor } from "./vehicle-editor";

export function VehicleCapacities({ vehicles }: { vehicles: Vehicle[] }) {
  const { t } = useTranslation();
  return (
    <Card
      className="min-w-0"
      title={<h2>{t("vehicleCapacities")}</h2>}
      extra={<VehicleEditor />}
    >
      {vehicles.length ? (
        <Listy
          items={vehicles.toSorted((a, b) =>
            a.code < b.code ? -1 : Number(a.code > b.code),
          )}
          rowKey="code"
          rowHoverable={false}
          styles={{ item: { paddingInline: 0 } }}
          itemRender={(vehicle, index) => (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-2.5 font-semibold">
                <Truck
                  className="size-5"
                  style={{ color: vehicleColor(index) }}
                  aria-hidden
                />
                <span>
                  {vehicleName(vehicle)}{" "}
                  <span className="text-xs font-normal text-muted-foreground">
                    {vehicle.code}
                  </span>
                </span>
              </span>
              <Space wrap size={4}>
                <Tag>{kg(vehicle.maxPayloadKg)}</Tag>
                <Tag>
                  {t("machinesWithCount", {
                    countLabel: count(vehicle.maxMachineCount),
                  })}
                </Tag>
                <VehicleEditor vehicle={vehicle} />
                <DeleteCatalogRecord resource="vehicles" code={vehicle.code} />
              </Space>
            </div>
          )}
        />
      ) : (
        <EmptyState>{t("noVehicles")}</EmptyState>
      )}
    </Card>
  );
}
