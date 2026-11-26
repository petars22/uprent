import { deleteCatalogRecord, type CatalogResource } from "@/api/catalog";
import { useTranslation } from "react-i18next";
import { CatalogDialog } from "./catalog-dialog";

export function DeleteCatalogRecord({
  resource,
  code,
}: {
  resource: CatalogResource;
  code: string;
}) {
  const { t } = useTranslation();
  const label = t(
    {
      orders: "deleteOrder",
      machines: "deleteMachine",
      locations: "deleteLocation",
      vehicles: "deleteVehicle",
      drivers: "deleteDriver",
    }[resource],
    { code },
  );
  return (
    <CatalogDialog
      resource={resource}
      trigger={t("delete")}
      triggerLabel={label}
      title={label}
      description={t("deleteRecordPrompt", { code })}
      confirm={t("delete")}
      destructive
      action={() => deleteCatalogRecord(resource, code)}
    />
  );
}
