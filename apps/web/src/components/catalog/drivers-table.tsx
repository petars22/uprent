import { driversQuery, saveCatalogRecord } from "@/api/catalog";
import { ErrorNotice, Loading } from "@/components/feedback";
import { vehicleName } from "@/utils/format";
import { useQuery } from "@tanstack/react-query";
import {
  vehicleDriverCodes,
  type Driver,
  type DriverWrite,
  type Vehicle,
} from "@up-rent/shared";
import { Form, Input, Space, Table } from "antd";
import { useTranslation } from "react-i18next";
import { CatalogDialog } from "./catalog-dialog";
import { TextField } from "./catalog-fields";
import { DeleteCatalogRecord } from "./delete-catalog-record";

export function DriversTable({ vehicles }: { vehicles: Vehicle[] }) {
  const { t } = useTranslation();
  const drivers = useQuery(driversQuery);
  return (
    <>
      <div className="flex justify-end pb-3">
        <DriverEditor />
      </div>
      {drivers.isPending && <Loading />}
      {drivers.error && (
        <ErrorNotice
          error={drivers.error}
          retry={() => void drivers.refetch()}
        />
      )}
      {drivers.data && (
        <Table<Driver>
          aria-label={t("drivers")}
          size="small"
          pagination={{
            pageSize: 10,
            hideOnSinglePage: true,
            showSizeChanger: false,
          }}
          scroll={{ x: "max-content" }}
          rowKey="code"
          dataSource={drivers.data}
          columns={[
            { title: t("code"), dataIndex: "code" },
            { title: t("name"), dataIndex: "name" },
            {
              title: t("assignedVehicles"),
              key: "vehicles",
              render: (_, driver) =>
                vehicles
                  .filter((vehicle) =>
                    vehicleDriverCodes(vehicle).includes(driver.code),
                  )
                  .map(vehicleName)
                  .join(", ") || "—",
            },
            {
              title: t("driverShift"),
              key: "shift",
              render: (_, driver) =>
                `${driver.shiftStart} – ${driver.shiftEnd}`,
            },
            {
              title: t("actions"),
              key: "actions",
              render: (_, driver) => (
                <Space size={4}>
                  <DriverEditor driver={driver} />
                  <DeleteCatalogRecord resource="drivers" code={driver.code} />
                </Space>
              ),
            },
          ]}
        />
      )}
    </>
  );
}

function DriverEditor({ driver }: { driver?: Driver }) {
  const { t } = useTranslation();
  const edit = driver && t("editDriver", { code: driver.code });
  return (
    <CatalogDialog<DriverWrite>
      resource="drivers"
      trigger={driver ? t("edit") : t("newDriver")}
      triggerLabel={edit}
      title={edit ?? t("newDriver")}
      description={t("driverFormHint")}
      confirm={t("save")}
      initialValues={driver ?? { shiftStart: "07:00", shiftEnd: "16:00" }}
      action={({ code, name, shiftStart, shiftEnd }) =>
        saveCatalogRecord(
          "drivers",
          { code, name, shiftStart, shiftEnd },
          driver?.code,
        )
      }
    >
      <TextField name="code" label={t("code")} maxLength={100} />
      <TextField name="name" label={t("name")} maxLength={200} />
      <div className="grid grid-cols-2 gap-x-3">
        {(["shiftStart", "shiftEnd"] as const).map((key) => (
          <Form.Item
            key={key}
            name={key}
            label={t(key)}
            rules={[{ required: true, message: t("requiredValue") }]}
          >
            <Input type="time" />
          </Form.Item>
        ))}
      </div>
    </CatalogDialog>
  );
}
