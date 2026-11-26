import { saveCatalogRecord } from "@/api/catalog";
import { vehicleEquipment, type Location, type Machine } from "@up-rent/shared";
import { Checkbox, Form, InputNumber, Select } from "antd";
import { GoogleRoadMap } from "../google-road-map";
import { pickerData } from "@up-rent/shared/road-map";
import { useTranslation } from "react-i18next";
import { CatalogDialog } from "./catalog-dialog";
import { NumberField, TextField } from "./catalog-fields";

function GeographicFields({ required }: { required: boolean }) {
  const { t } = useTranslation();
  const form = Form.useFormInstance();
  const lat = Form.useWatch("latitude", form),
    lng = Form.useWatch("longitude", form);
  return (
    <>
      <GoogleRoadMap
        data={pickerData(lat, lng)}
        onEvent={(e) => {
          if (e.type === "pick")
            form.setFieldsValue({
              latitude: +e.lat.toFixed(6),
              longitude: +e.lng.toFixed(6),
            });
        }}
      />
      <div className="grid grid-cols-2 gap-3">
        {(["latitude", "longitude"] as const).map((key, i) => (
          <Form.Item
            key={key}
            name={key}
            label={t(key)}
            rules={[
              {
                required: required || (i === 0 ? lng : lat) != null,
                type: "number",
                min: i === 0 ? -90 : -180,
                max: i === 0 ? 90 : 180,
              },
            ]}
          >
            <InputNumber style={{ width: "100%" }} />
          </Form.Item>
        ))}
      </div>
    </>
  );
}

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
        {(["transportLengthM", "transportWidthM"] as const).map((key) => (
          <Form.Item key={key} name={key} label={t(key)}>
            <InputNumber min={0} style={{ width: "100%" }} />
          </Form.Item>
        ))}
        <Form.Item name="requiredEquipment" label={t("requiredEquipment")}>
          <Select
            mode="multiple"
            options={vehicleEquipment.map((item) => ({
              value: item,
              label: t("equipment." + item),
            }))}
          />
        </Form.Item>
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
      <GeographicFields required={!location || location.latitude != null} />
      {location && (
        <div className="grid grid-cols-2 gap-3">
          <NumberField name="xKm" label="X (km)" />
          <NumberField name="yKm" label="Y (km)" />
        </div>
      )}
      <Form.Item name="isBase" valuePropName="checked">
        <Checkbox>{t("setBase")}</Checkbox>
      </Form.Item>
    </CatalogDialog>
  );
}
