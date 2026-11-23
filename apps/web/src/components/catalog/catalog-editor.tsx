import { saveCatalogRecord } from "@/api/catalog";
import type { Location, Machine } from "@up-rent/shared";
import { Checkbox, Form } from "antd";
import { useTranslation } from "react-i18next";
import { CatalogDialog } from "./catalog-dialog";
import { NumberField, TextField } from "./catalog-fields";

export function CatalogEditor(
  props:
    | { resource: "machines"; record?: Machine }
    | { resource: "locations"; record?: Location },
) {
  const { t } = useTranslation();
  if (props.resource === "machines") {
    const machine = props.record;
    const editLabel = machine && t("editMachine", { code: machine.code });
    return (
      <CatalogDialog<Machine>
        resource="machines"
        trigger={machine ? t("edit") : t("newMachine")}
        triggerLabel={editLabel}
        title={editLabel ?? t("newMachine")}
        description={t("machineFormHint")}
        confirm={t("save")}
        initialValues={machine}
        action={(values) =>
          saveCatalogRecord("machines", values, machine?.code)
        }
      >
        <TextField name="code" label={t("code")} maxLength={100} />
        <NumberField name="weightKg" label={t("weightKg")} positiveInteger />
      </CatalogDialog>
    );
  }

  const location = props.record;
  const editLabel = location && t("editLocation", { code: location.code });
  return (
    <CatalogDialog<Location>
      resource="locations"
      trigger={location ? t("edit") : t("newLocation")}
      triggerLabel={editLabel}
      title={editLabel ?? t("newLocation")}
      description={t("locationFormHint")}
      confirm={t("save")}
      initialValues={location ?? { isBase: false }}
      action={(values) =>
        saveCatalogRecord("locations", values, location?.code)
      }
    >
      <TextField name="code" label={t("code")} maxLength={100} />
      <TextField name="name" label={t("name")} maxLength={200} />
      <div className="grid grid-cols-2 gap-3">
        <NumberField name="xKm" label="X (km)" />
        <NumberField name="yKm" label="Y (km)" />
      </div>
      <Form.Item name="isBase" valuePropName="checked">
        <Checkbox>{t("setBase")}</Checkbox>
      </Form.Item>
    </CatalogDialog>
  );
}
