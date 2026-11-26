import { ApiFailure, type CatalogResource } from "@up-rent/api-client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import { Alert, Modal, View } from "react-native";
import {
  CatalogEditor,
  newLabel,
  type CatalogRecord,
} from "@/components/catalog-editor";
import { GoogleRoadMap } from "@/components/google-road-map";
import { roadMapData } from "@up-rent/shared/road-map";
import { vehicleDriverCodes } from "@up-rent/shared";
import {
  Button,
  Failure,
  Label,
  Loading,
  Panel,
  Screen,
  styles,
} from "@/components/ui";
import { catalog } from "@/lib/api";
import { CatalogRecordCard } from "@/components/catalog-record-card";
import { errorMessage } from "@/lib/error-message";

export default function CatalogScreen() {
  const { t } = useTranslation();
  const client = useQueryClient();
  const orders = useQuery(catalog.ordersQuery);
  const machines = useQuery(catalog.machinesQuery);
  const locations = useQuery(catalog.locationsQuery);
  const vehicles = useQuery(catalog.vehiclesQuery);
  const drivers = useQuery(catalog.driversQuery);
  const [resource, setResource] =
    useState<Exclude<CatalogResource, "vehicles">>("orders");
  const [editing, setEditing] = useState<{
    resource: CatalogResource;
    record?: CatalogRecord;
  }>();
  const remove = useMutation({
    mutationFn: ({
      resource,
      code,
    }: {
      resource: CatalogResource;
      code: string;
    }) => catalog.deleteCatalogRecord(resource, code),
    onSuccess: async (_data, removed) => {
      Alert.alert(t("deleted"));
      await client.invalidateQueries({ queryKey: [removed.resource] });
      if (removed.resource === "drivers")
        await client.invalidateQueries({ queryKey: ["vehicles"] });
    },
    onError(error) {
      const reason =
        error instanceof ApiFailure && error.code === "BASE_REQUIRED"
          ? t("mobile.deleteDepotBlocked")
          : errorMessage(error, t);
      Alert.alert(t("mobile.deleteFailed"), reason);
    },
  });
  const queries = { orders, machines, locations, vehicles, drivers };
  const active = queries[resource];
  function recordCard(kind: CatalogResource, record: CatalogRecord) {
    return (
      <CatalogRecordCard
        key={kind + ":" + record.code}
        record={record}
        driver={
          "maxPayloadKg" in record
            ? vehicleDriverCodes(record)
                .map(
                  (code) =>
                    drivers.data?.find((driver) => driver.code === code)
                      ?.name ?? code,
                )
                .join(", ")
            : undefined
        }
        vehicles={
          kind === "drivers"
            ? vehicles.data?.filter((vehicle) =>
                vehicleDriverCodes(vehicle).includes(record.code),
              )
            : undefined
        }
        deleting={remove.isPending}
        onEdit={() => setEditing({ resource: kind, record })}
        onDelete={() => remove.mutate({ resource: kind, code: record.code })}
      />
    );
  }

  return (
    <Screen>
      <Label size="title">{t("dashboardTitle")}</Label>
      <Label size="subtle">{t("dashboardIntro")}</Label>
      <Button
        kind="primary"
        title={t("planner")}
        onPress={() => router.navigate("/planner")}
      />
      <Panel>
        <Label size="section">{t("locationLayout")}</Label>
        {locations.isPending && <Loading />}
        <Failure
          error={locations.error}
          retry={() => void locations.refetch()}
        />
        {locations.data && <GoogleRoadMap data={roadMapData(locations.data)} />}
      </Panel>
      <Label size="section">
        {t("vehicleCapacities")} · {vehicles.data?.length ?? "—"}
      </Label>
      <Button
        title={t("newVehicle")}
        onPress={() => setEditing({ resource: "vehicles" })}
      />
      <Failure error={vehicles.error} retry={() => void vehicles.refetch()} />
      {vehicles.isPending && <Loading />}
      {vehicles.data?.length === 0 && <Label>{t("noVehicles")}</Label>}
      {vehicles.data?.map((v) => recordCard("vehicles", v))}
      <Label size="section">{t("inputData")}</Label>
      <View style={styles.row}>
        {(["orders", "machines", "locations", "drivers"] as const).map(
          (key) => (
            <Button
              key={key}
              title={t(key) + " · " + (queries[key].data?.length ?? "—")}
              kind={resource === key ? "primary" : "secondary"}
              onPress={() => {
                setResource(key);
                setEditing(undefined);
              }}
            />
          ),
        )}
      </View>
      {editing && (
        <Modal
          visible
          animationType="slide"
          presentationStyle="pageSheet"
          onRequestClose={() => setEditing(undefined)}
        >
          <Screen>
            <CatalogEditor
              resource={editing.resource}
              record={editing.record}
              machines={machines.data ?? []}
              locations={locations.data ?? []}
              drivers={drivers.data ?? []}
              onClose={() => setEditing(undefined)}
            />
          </Screen>
        </Modal>
      )}
      <Button
        title={t(newLabel[resource])}
        kind="primary"
        onPress={() => setEditing({ resource })}
      />
      <Failure error={active.error} retry={() => void active.refetch()} />
      {active.isPending && <Loading />}
      {active.data?.length === 0 && (
        <Label size="subtle">{t("mobile.missingData")}</Label>
      )}
      {active.data?.map((record) => recordCard(resource, record))}
    </Screen>
  );
}
