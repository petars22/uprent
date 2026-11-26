import type { CatalogResource, CatalogRecords } from "@up-rent/api-client";
import {
  VEHICLE_LENGTH_LIMIT_M,
  vehicleDriverCodes,
  driverWriteSchema,
  locationWriteSchema,
  machineWriteSchema,
  newOrderSchema,
  vehicleWriteSchema,
  vehicleEquipment,
  vehicleNumericFields,
  vehicleTimeFields,
  type Driver,
  type Location,
  type Machine,
} from "@up-rent/shared";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { catalog } from "@/lib/api";
import { kg, locationName } from "@/lib/format";
import { Button, Choice, Failure, Field, Label, Panel, styles } from "./ui";
import { GoogleRoadMap } from "./google-road-map";
import { pickerData } from "@up-rent/shared/road-map";

export type CatalogRecord = CatalogRecords[CatalogResource];
export const newLabel = {
  drivers: "newDriver",
  vehicles: "newVehicle",
  machines: "newMachine",
  locations: "newLocation",
  orders: "newOrder",
} as const;

function initialValues(record?: CatalogRecord) {
  return Object.fromEntries(
    Object.entries(record ?? {}).flatMap(([key, value]) =>
      typeof value === "object" ? [] : [[key, String(value)]],
    ),
  );
}

function numberValue(value?: string) {
  return value?.trim() ? Number(value.trim().replace(",", ".")) : Number.NaN;
}

function parsed<T>(result: { success: true; data: T } | { success: false }) {
  if (!result.success) throw new Error("catalog-validation");
  return result.data;
}

export function CatalogEditor({
  resource,
  record,
  machines,
  locations,
  drivers,
  onClose,
}: {
  resource: CatalogResource;
  record?: CatalogRecord;
  machines: Machine[];
  locations: Location[];
  drivers: Driver[];
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [values, setValues] = useState(() =>
    record || resource !== "drivers"
      ? initialValues(record)
      : ({
          shiftStart: "07:00",
          shiftEnd: "16:00",
        } as Record<string, string>),
  );
  const [equipment, setEquipment] = useState(() =>
    record && "maxPayloadKg" in record ? (record.equipment ?? []) : [],
  );
  const [requiredEquipment, setRequiredEquipment] = useState(() =>
    record && "weightKg" in record ? (record.requiredEquipment ?? []) : [],
  );
  const [driverCodes, setDriverCodes] = useState(() =>
    record && "maxPayloadKg" in record ? vehicleDriverCodes(record) : [],
  );
  const [openPicker, setOpenPicker] = useState<string>();
  const client = useQueryClient();
  const change = (key: string, value: string) =>
    setValues((previous) => ({ ...previous, [key]: value }));
  const mutation = useMutation({
    async mutationFn() {
      switch (resource) {
        case "drivers":
          return catalog.saveCatalogRecord(
            resource,
            parsed(
              driverWriteSchema.safeParse({
                code: values.code,
                name: values.name,
                shiftStart: values.shiftStart?.trim(),
                shiftEnd: values.shiftEnd?.trim(),
              }),
            ),
            record?.code,
          );
        case "orders":
          return catalog.saveCatalogRecord(
            resource,
            parsed(
              newOrderSchema.safeParse({
                machineCode: values.machineCode,
                pickupLocationCode: values.pickupLocationCode,
                deliveryLocationCode: values.deliveryLocationCode,
              }),
            ),
            record?.code,
          );
        case "machines":
          return catalog.saveCatalogRecord(
            resource,
            parsed(
              machineWriteSchema.safeParse({
                code: values.code,
                weightKg: numberValue(values.weightKg),
                transportLengthM: values.transportLengthM?.trim()
                  ? numberValue(values.transportLengthM)
                  : null,
                transportWidthM: values.transportWidthM?.trim()
                  ? numberValue(values.transportWidthM)
                  : null,
                requiredEquipment,
              }),
            ),
            record?.code,
          );
        case "vehicles":
          return catalog.saveCatalogRecord(
            resource,
            parsed(
              vehicleWriteSchema.safeParse({
                code: values.code,
                name: values.name,
                maxPayloadKg: numberValue(values.maxPayloadKg),
                maxMachineCount: numberValue(values.maxMachineCount),
                driverCodes,
                equipment,
                ...Object.fromEntries(
                  vehicleNumericFields.map((key) => [
                    key,
                    values[key]?.trim() ? numberValue(values[key]) : null,
                  ]),
                ),
                ...Object.fromEntries(
                  vehicleTimeFields.map((key) => [
                    key,
                    values[key]?.trim() || null,
                  ]),
                ),
              }),
            ),
            record?.code,
          );
        case "locations":
          if (
            (!record || ("latitude" in record && record.latitude != null)) &&
            (!values.latitude?.trim() || !values.longitude?.trim())
          )
            throw new Error("catalog-validation");
          return catalog.saveCatalogRecord(
            resource,
            parsed(
              locationWriteSchema.safeParse({
                code: values.code,
                name: values.name,
                xKm: values.xKm?.trim() ? numberValue(values.xKm) : undefined,
                yKm: values.yKm?.trim() ? numberValue(values.yKm) : undefined,
                latitude: values.latitude?.trim()
                  ? numberValue(values.latitude)
                  : null,
                longitude: values.longitude?.trim()
                  ? numberValue(values.longitude)
                  : null,
                isBase: values.isBase === "true",
              }),
            ),
            record?.code,
          );
      }
    },
    async onSuccess() {
      await client.invalidateQueries({ queryKey: [resource] });
      if (resource === "machines" || resource === "locations")
        await client.invalidateQueries({ queryKey: ["orders"] });
      if (resource === "drivers")
        await client.invalidateQueries({ queryKey: ["vehicles"] });
      onClose();
    },
  });
  const validationFailed =
    mutation.error instanceof Error &&
    mutation.error.message === "catalog-validation";
  const lengthTooLong =
    resource === "vehicles" &&
    numberValue(values.lengthM) > VEHICLE_LENGTH_LIMIT_M;

  function field(
    key: string,
    label = key,
    numeric = false,
    placeholder?: string,
  ) {
    return (
      <Field
        key={key}
        label={t(label)}
        value={values[key] ?? ""}
        placeholder={placeholder}
        keyboardType={numeric ? "numbers-and-punctuation" : "default"}
        onChangeText={(value) => change(key, value)}
      />
    );
  }

  function picker(
    key: string,
    label: string,
    options: { code: string; label: string }[],
    placeholder = key === "machineCode" ? "selectMachine" : "selectLocation",
  ) {
    const selected = options.find((option) => option.code === values[key]);
    return (
      <View style={{ gap: 4 }}>
        <Label size="subtle">{t(label)}</Label>
        <Button
          title={selected?.label ?? t(placeholder)}
          onPress={() => setOpenPicker(openPicker === key ? undefined : key)}
        />
        {openPicker === key &&
          options.map((option) => (
            <Choice
              key={option.code}
              label={option.label}
              checked={selected?.code === option.code}
              onChange={() => {
                change(key, option.code);
                setOpenPicker(undefined);
              }}
            />
          ))}
      </View>
    );
  }

  const locationOptions = locations.map((location) => ({
    code: location.code,
    label: location.code + " · " + locationName(location),
  }));
  return (
    <Panel>
      <Label size="section">
        {record ? t("edit") + " · " + record.code : t(newLabel[resource])}
      </Label>
      {resource === "orders" ? (
        <>
          {picker(
            "machineCode",
            "machine",
            machines.map((machine) => ({
              code: machine.code,
              label: machine.code + " · " + kg(machine.weightKg),
            })),
          )}
          {picker(
            "pickupLocationCode",
            "pickupLocation",
            locationOptions.filter(
              (option) => option.code !== values.deliveryLocationCode,
            ),
          )}
          {picker(
            "deliveryLocationCode",
            "deliveryLocation",
            locationOptions.filter(
              (option) => option.code !== values.pickupLocationCode,
            ),
          )}
        </>
      ) : (
        <>
          {field("code")}
          {resource !== "machines" && field("name")}
          {resource === "machines" && (
            <>
              {field("weightKg", "weightKg", true)}
              {field("transportLengthM", "transportLengthM", true)}
              {field("transportWidthM", "transportWidthM", true)}
              <Label size="subtle">{t("requiredEquipment")}</Label>
              {vehicleEquipment.map((item) => (
                <Choice
                  key={item}
                  label={t("equipment." + item)}
                  checked={requiredEquipment.includes(item)}
                  onChange={() =>
                    setRequiredEquipment((current) =>
                      current.includes(item)
                        ? current.filter((choice) => choice !== item)
                        : [...current, item],
                    )
                  }
                />
              ))}
            </>
          )}
          {resource === "drivers" && (
            <>
              {field("shiftStart", "shiftStart", true, "07:00")}
              {field("shiftEnd", "shiftEnd", true, "16:00")}
              <Label size="subtle">{t("driverFormHint")}</Label>
            </>
          )}
          {resource === "vehicles" && (
            <>
              {field("maxPayloadKg", "payloadKg", true)}
              {field("maxMachineCount", "machineLimit", true)}
              <Label size="subtle">{t("drivers")}</Label>
              {drivers.map(({ code, name }) => (
                <Choice
                  key={code}
                  label={name}
                  checked={driverCodes.includes(code)}
                  onChange={() =>
                    setDriverCodes((current) =>
                      current.includes(code)
                        ? current.filter((item) => item !== code)
                        : [...current, code],
                    )
                  }
                />
              ))}
              <Label size="subtle">{t("vehicleEquipment")}</Label>
              {vehicleEquipment.map((item) => (
                <Choice
                  key={item}
                  label={t("equipment." + item)}
                  checked={equipment.includes(item)}
                  onChange={() =>
                    setEquipment((current) =>
                      current.includes(item)
                        ? current.filter((choice) => choice !== item)
                        : [...current, item],
                    )
                  }
                />
              ))}
              {vehicleTimeFields.map((key) => field(key, key, true, "HH:mm"))}
              {vehicleNumericFields.map((key) => field(key, key, true))}
              {lengthTooLong && (
                <Label>
                  {t("vehicleLengthLimit", { limit: VEHICLE_LENGTH_LIMIT_M })}
                </Label>
              )}
              <Label size="subtle">{t("heightHint")}</Label>
            </>
          )}
          {resource === "locations" && (
            <>
              <Label size="subtle">{t("geoLocationHint")}</Label>
              <GoogleRoadMap
                data={pickerData(
                  numberValue(values.latitude),
                  numberValue(values.longitude),
                )}
                onEvent={(e) => {
                  if (e.type === "pick")
                    setValues((prev) => ({
                      ...prev,
                      latitude: e.lat.toFixed(6),
                      longitude: e.lng.toFixed(6),
                    }));
                }}
              />
              {field("latitude", "latitude", true)}
              {field("longitude", "longitude", true)}
              {record && (
                <>
                  {field("xKm", "X (km)", true)}
                  {field("yKm", "Y (km)", true)}
                </>
              )}
              <Choice
                label={t("setBase")}
                checked={values.isBase === "true"}
                onChange={() =>
                  change("isBase", values.isBase === "true" ? "false" : "true")
                }
              />
            </>
          )}
        </>
      )}
      {validationFailed ? (
        <Label>
          {t(resource === "orders" ? "orderRequirements" : "requiredValue")}
        </Label>
      ) : (
        <Failure error={mutation.error} />
      )}
      <View style={styles.row}>
        <Button
          kind="primary"
          title={t("save")}
          disabled={mutation.isPending || lengthTooLong}
          onPress={() => mutation.mutate()}
        />
        <Button
          title={t("cancel")}
          disabled={mutation.isPending}
          onPress={onClose}
        />
      </View>
    </Panel>
  );
}
