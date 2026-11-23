import { saveCatalogRecord } from "@/api/catalog";
import { kg, locationName } from "@/utils/format";
import type {
  Location,
  Machine,
  NewOrder,
  OrderDetails,
} from "@up-rent/shared";
import { Form, Select } from "antd";
import { useTranslation } from "react-i18next";
import { CatalogDialog } from "./catalog-dialog";

const locationFields = [
  {
    name: "pickupLocationCode",
    other: "deliveryLocationCode",
    label: "pickupLocation",
  },
  {
    name: "deliveryLocationCode",
    other: "pickupLocationCode",
    label: "deliveryLocation",
  },
] as const;

export default function OrderEditor({
  machines,
  locations,
  order,
}: {
  machines: Machine[];
  locations: Location[];
  order?: OrderDetails;
}) {
  const { t } = useTranslation();
  const canCreate = machines.length > 0 && locations.length >= 2;
  const editLabel = order && t("editOrder", { code: order.code });
  return (
    <div
      className={
        order ? undefined : "flex flex-wrap items-center justify-end gap-2 pb-3"
      }
    >
      {!order && !canCreate && (
        <p role="status" className="mr-auto text-muted-foreground">
          {t("orderRequirements")}
        </p>
      )}
      <CatalogDialog<NewOrder>
        resource="orders"
        trigger={order ? t("edit") : t("newOrder")}
        triggerLabel={editLabel}
        title={editLabel ?? t("newTransportOrder")}
        description={t("orderHint")}
        confirm={t("saveOrder")}
        disabled={!canCreate}
        initialValues={
          order && {
            machineCode: order.machineCode,
            pickupLocationCode:
              order.pickupLocationCode === order.deliveryLocationCode
                ? undefined
                : order.pickupLocationCode,
            deliveryLocationCode: order.deliveryLocationCode,
          }
        }
        action={(values) => saveCatalogRecord("orders", values, order?.code)}
      >
        <Form.Item
          name="machineCode"
          label={t("machine")}
          rules={[{ required: true, message: t("selectMachineRequired") }]}
        >
          <Select
            placeholder={t("selectMachine")}
            options={machines.map(({ code, weightKg }) => ({
              value: code,
              label: `${code} · ${kg(weightKg)}`,
            }))}
          />
        </Form.Item>
        {locationFields.map(({ name, other, label }) => (
          <Form.Item
            key={name}
            noStyle
            shouldUpdate={(previous, current) =>
              previous[other] !== current[other]
            }
          >
            {({ getFieldValue }) => (
              <Form.Item
                name={name}
                label={t(label)}
                rules={[
                  { required: true, message: t("selectLocationRequired") },
                ]}
              >
                <Select
                  allowClear
                  placeholder={t("selectLocation")}
                  options={locations.map((location) => ({
                    value: location.code,
                    label: `${location.code} · ${locationName(location)}`,
                    disabled: location.code === getFieldValue(other),
                  }))}
                />
              </Form.Item>
            )}
          </Form.Item>
        ))}
      </CatalogDialog>
    </div>
  );
}
