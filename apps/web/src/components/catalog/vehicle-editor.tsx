import { driversQuery, saveCatalogRecord } from "@/api/catalog";
import { useQuery } from "@tanstack/react-query";
import {
  VEHICLE_LENGTH_LIMIT_M,
  vehicleEquipment,
  vehicleDriverCodes,
  vehicleNumericFields,
  vehicleTimeFields,
  type Vehicle,
  type VehicleWrite,
} from "@up-rent/shared";
import { Form, Input, InputNumber, Select } from "antd";
import { useTranslation } from "react-i18next";
import { CatalogDialog } from "./catalog-dialog";
import { NumberField, TextField } from "./catalog-fields";

export function VehicleEditor({ vehicle }: { vehicle?: Vehicle }) {
  const { t, i18n } = useTranslation();
  const drivers = useQuery(driversQuery);
  const editLabel = vehicle && t("editVehicle", { code: vehicle.code });
  return (
    <CatalogDialog<VehicleWrite>
      resource="vehicles"
      trigger={vehicle ? t("edit") : t("newVehicle")}
      triggerLabel={editLabel}
      title={editLabel ?? t("newVehicle")}
      description={t("vehicleFormHint")}
      confirm={t("save")}
      initialValues={
        vehicle && { ...vehicle, driverCodes: vehicleDriverCodes(vehicle) }
      }
      action={(values) =>
        saveCatalogRecord(
          "vehicles",
          {
            ...values,
            driverCodes: values.driverCodes ?? [],
            availableFrom: values.availableFrom || null,
            availableUntil: values.availableUntil || null,
          },
          vehicle?.code,
        )
      }
    >
      <TextField name="code" label={t("code")} maxLength={100} />
      <TextField name="name" label={t("name")} maxLength={200} />
      <div className="grid grid-cols-2 gap-3">
        <NumberField
          name="maxPayloadKg"
          label={t("payloadKg")}
          positiveInteger
        />
        <NumberField
          name="maxMachineCount"
          label={t("machineLimit")}
          positiveInteger
        />
      </div>
      <Form.Item name="driverCodes" label={t("drivers")}>
        <Select
          mode="multiple"
          loading={drivers.isPending}
          options={(drivers.data ?? []).map((driver) => ({
            value: driver.code,
            label: driver.name,
          }))}
          placeholder={t("noAssignedDriver")}
        />
      </Form.Item>
      <Form.Item name="equipment" label={t("vehicleEquipment")}>
        <Select
          mode="multiple"
          options={vehicleEquipment.map((item) => ({
            value: item,
            label: t("equipment." + item),
          }))}
        />
      </Form.Item>
      <div className="grid grid-cols-2 gap-x-3">
        {vehicleTimeFields.map((key) => (
          <Form.Item key={key} name={key} label={t(key)}>
            <Input type="time" />
          </Form.Item>
        ))}
        {vehicleNumericFields.map((key) => (
          <Form.Item
            key={key}
            name={key}
            label={t(key)}
            rules={
              key === "lengthM"
                ? [
                    {
                      type: "number",
                      max: VEHICLE_LENGTH_LIMIT_M,
                      message: t("vehicleLengthLimit", {
                        limit: VEHICLE_LENGTH_LIMIT_M,
                      }),
                    },
                  ]
                : undefined
            }
          >
            <InputNumber
              min={0}
              decimalSeparator={i18n.resolvedLanguage === "hr" ? "," : "."}
              style={{ width: "100%" }}
            />
          </Form.Item>
        ))}
      </div>
      <p className="text-muted-foreground">{t("heightHint")}</p>
    </CatalogDialog>
  );
}
