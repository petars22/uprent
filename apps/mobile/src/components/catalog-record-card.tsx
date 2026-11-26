import { useTranslation } from "react-i18next";
import { Alert, View } from "react-native";
import type { CatalogRecord } from "./catalog-editor";
import { Button, Label, Panel, styles } from "./ui";
import { count, kg, km, locationName, vehicleName } from "@/lib/format";
import type { Vehicle } from "@up-rent/shared";
import { VehiclePhoto } from "./vehicle-photo";

export function CatalogRecordCard({
  record,
  onEdit,
  onDelete,
  deleting,
  driver,
  vehicles,
}: {
  record: CatalogRecord;
  onEdit: () => void;
  onDelete: () => void;
  deleting: boolean;
  driver?: string;
  vehicles?: Vehicle[];
}) {
  const { t } = useTranslation();
  let title = record.code;
  let details: string;
  if ("maxPayloadKg" in record) {
    title = vehicleName(record);
    details = t("vehicleCapacity", {
      payload: kg(record.maxPayloadKg),
      machines: count(record.maxMachineCount),
    });
  } else if ("machine" in record) {
    details = [
      record.machineCode,
      record.pickupLocationCode + " → " + record.deliveryLocationCode,
      kg(record.machine.weightKg),
    ].join(" · ");
  } else if ("isBase" in record) {
    const coordinates =
      record.latitude != null && record.longitude != null
        ? "GPS " + record.latitude + ", " + record.longitude
        : "X " + km(record.xKm) + " / Y " + km(record.yKm);
    details = locationName(record) + " · " + coordinates;
  } else if ("drivingMinutes" in record) {
    title = record.name + " · " + record.code;
    details = `${record.shiftStart} – ${record.shiftEnd}`;
  } else {
    details = kg(record.weightKg);
  }
  return (
    <Panel>
      <Label size="section">{title}</Label>
      {"maxPayloadKg" in record && <VehiclePhoto vehicle={record} />}
      <Label size="subtle">{details}</Label>
      {driver && (
        <Label size="subtle">
          {t("drivers")}
          {": "}
          {driver}
        </Label>
      )}
      {!!vehicles?.length && (
        <Label size="subtle">
          {t("assignedVehicles")}
          {": "}
          {vehicles.map(vehicleName).join(", ")}
        </Label>
      )}
      {"heightM" in record && record.heightM != null && (
        <Label size="subtle">
          {t("vehicleHeight", { value: count(record.heightM) })}
        </Label>
      )}
      <View style={styles.row}>
        <Button title={t("edit")} onPress={onEdit} />
        <Button
          title={t("delete")}
          kind="danger"
          disabled={deleting}
          onPress={() =>
            Alert.alert(
              t("mobile.confirmDelete"),
              t("deleteRecordPrompt", { code: record.code }),
              [
                { text: t("cancel"), style: "cancel" },
                { text: t("delete"), style: "destructive", onPress: onDelete },
              ],
            )
          }
        />
      </View>
    </Panel>
  );
}
