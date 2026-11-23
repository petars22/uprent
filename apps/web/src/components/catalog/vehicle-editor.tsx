import { saveCatalogRecord } from "@/api/catalog";
import type { Vehicle } from "@up-rent/shared";
import { useTranslation } from "react-i18next";
import { CatalogDialog } from "./catalog-dialog";
import { NumberField, TextField } from "./catalog-fields";

export function VehicleEditor({ vehicle }: { vehicle?: Vehicle }) {
  const { t } = useTranslation();
  const editLabel = vehicle && t("editVehicle", { code: vehicle.code });
  return (
    <CatalogDialog<Vehicle>
      resource="vehicles"
      trigger={vehicle ? t("edit") : t("newVehicle")}
      triggerLabel={editLabel}
      title={editLabel ?? t("newVehicle")}
      description={t("vehicleFormHint")}
      confirm={t("save")}
      initialValues={vehicle}
      action={(values) => saveCatalogRecord("vehicles", values, vehicle?.code)}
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
    </CatalogDialog>
  );
}
