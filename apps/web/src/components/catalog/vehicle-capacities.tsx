import { EmptyState } from "@/components/feedback";
import { driversQuery } from "@/api/catalog";
import { useQuery } from "@tanstack/react-query";
import { count, kg, vehicleName } from "@/utils/format";
import { vehicleColor } from "@/utils/vehicle-color";
import { vehicleDriverCodes, type Vehicle } from "@up-rent/shared";
import { Card, Space, Tag } from "antd";
import { Truck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { DeleteCatalogRecord } from "./delete-catalog-record";
import { VehicleEditor } from "./vehicle-editor";
import { VehiclePhoto } from "./vehicle-photo";

export function VehicleCapacities({ vehicles }: { vehicles: Vehicle[] }) {
  const { t } = useTranslation();
  const drivers = useQuery(driversQuery);
  const driverNames = new Map(
    drivers.data?.map(({ code, name }) => [code, name]),
  );
  return (
    <Card
      className="min-w-0"
      title={<h2>{t("vehicleCapacities")}</h2>}
      extra={<VehicleEditor />}
    >
      {vehicles.length ? (
        <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,19rem),1fr))] gap-4">
          {vehicles
            .toSorted((a, b) => a.code.localeCompare(b.code))
            .map((vehicle, index) => {
              const codes = vehicleDriverCodes(vehicle);
              return (
                <li key={vehicle.code} className="min-w-0">
                  <Card
                    size="small"
                    className="flex h-full flex-col"
                    classNames={{ body: "flex flex-1 flex-col gap-3" }}
                  >
                    <div className="flex items-start gap-3">
                      <Truck
                        aria-hidden
                        className="mt-0.5 size-5 shrink-0"
                        style={{ color: vehicleColor(index) }}
                      />
                      <div className="min-w-0 break-words">
                        <h3 className="text-base leading-tight font-semibold">
                          {vehicleName(vehicle)}
                        </h3>
                        <span className="text-xs text-muted-foreground">
                          {vehicle.code}
                        </span>
                      </div>
                    </div>
                    <VehiclePhoto vehicle={vehicle} />
                    <dl className="grid grid-cols-3 gap-2 border-y border-border py-3">
                      {[
                        [t("vehiclePayloadLabel"), kg(vehicle.maxPayloadKg)],
                        [
                          t("vehicleHeightLabel"),
                          vehicle.heightM == null
                            ? "—"
                            : count(vehicle.heightM) + " m",
                        ],
                        [t("machineLimit"), count(vehicle.maxMachineCount)],
                      ].map(([label, value]) => (
                        <div
                          key={label}
                          className="flex min-w-0 flex-col justify-between gap-1"
                        >
                          <dt className="text-xs text-muted-foreground">
                            {label}
                          </dt>
                          <dd className="break-words font-semibold tabular-nums">
                            {value}
                          </dd>
                        </div>
                      ))}
                    </dl>
                    <div>
                      <p className="mb-1.5 text-xs font-medium text-muted-foreground">
                        {t("drivers")}
                      </p>
                      {codes.length ? (
                        <div className="flex flex-wrap gap-1.5">
                          {codes.map((code) => (
                            <Tag
                              key={code}
                              className="m-0! max-w-full whitespace-normal break-words"
                            >
                              {driverNames.get(code) ?? code}
                            </Tag>
                          ))}
                        </div>
                      ) : (
                        <span className="text-sm text-muted-foreground">
                          {t("noAssignedDriver")}
                        </span>
                      )}
                    </div>
                    <div className="mt-auto pt-1">
                      <Space wrap size={6}>
                        <VehicleEditor vehicle={vehicle} />
                        <DeleteCatalogRecord
                          resource="vehicles"
                          code={vehicle.code}
                        />
                      </Space>
                    </div>
                  </Card>
                </li>
              );
            })}
        </ul>
      ) : (
        <EmptyState>{t("noVehicles")}</EmptyState>
      )}
    </Card>
  );
}
