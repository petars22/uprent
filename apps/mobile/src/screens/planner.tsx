import DateTimePicker from "@react-native-community/datetimepicker";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DEFAULT_RULES, DEFAULT_SETTINGS } from "@up-rent/shared";
import { router } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Platform, View } from "react-native";
import {
  Button,
  Choice,
  Failure,
  Field,
  Label,
  Loading,
  Panel,
  Screen,
  styles,
} from "@/components/ui";
import { catalog, optimizations } from "@/lib/api";
import { GoogleRoadMap } from "@/components/google-road-map";
import { roadMapData } from "@up-rent/shared/road-map";
import { kg, scheduleStart, scheduleTimeZone, vehicleName } from "@/lib/format";

function Selection({
  title,
  emptyHint,
  disabled,
  options,
  selection,
  onChange,
}: {
  title: string;
  emptyHint: string;
  disabled: boolean;
  options: { code: string; label: string }[];
  selection: string[] | null;
  onChange: (codes: string[] | null) => void;
}) {
  const { t } = useTranslation();
  if (!options.length)
    return (
      <Panel>
        <Label size="section">{title}</Label>
        <Label size="subtle">{emptyHint}</Label>
      </Panel>
    );
  const selected = options
    .filter((option) => selection === null || selection.includes(option.code))
    .map((option) => option.code);
  return (
    <Panel>
      <Label size="section">{title}</Label>
      <Choice
        label={t("selectAll")}
        disabled={disabled}
        checked={options.length > 0 && selected.length === options.length}
        onChange={() =>
          onChange(selected.length === options.length ? [] : null)
        }
      />
      <Label size="subtle">
        {t("selectedCount", {
          selected: selected.length,
          total: options.length,
        })}
      </Label>
      {options.map(({ code, label }) => (
        <Choice
          key={code}
          label={label}
          disabled={disabled}
          checked={selected.includes(code)}
          onChange={() => {
            onChange(
              selected.includes(code)
                ? selected.filter((item) => item !== code)
                : [...selected, code],
            );
          }}
        />
      ))}
    </Panel>
  );
}

export default function PlannerScreen() {
  const { t } = useTranslation();
  const client = useQueryClient();
  const orders = useQuery(catalog.ordersQuery);
  const vehicles = useQuery(catalog.vehiclesQuery);
  const [orderSelection, setOrderSelection] = useState<string[] | null>(null);
  const [vehicleSelection, setVehicleSelection] = useState<string[] | null>(
    null,
  );
  const [custom, setCustom] = useState(false);
  const [start, setStart] = useState(() => new Date());
  const [picker, setPicker] = useState<"date" | "time">();
  const [rounds, setRounds] = useState(String(DEFAULT_SETTINGS.maxIterations));
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [mode, setMode] = useState("local");
  const locations = useQuery({
    ...catalog.locationsQuery,
    enabled: mode !== "local",
  });
  const validation = useMutation({
    mutationFn: optimizations.validateGoogle,
    onSuccess: () => Alert.alert(t("googleValid")),
  });

  const optimize = useMutation({
    mutationFn: optimizations.createPreview,
    onSuccess(run) {
      client.setQueryData(optimizations.previewQuery(run.id).queryKey, run);
      router.push({
        pathname: "/result",
        params: { id: run.id, preview: "1" },
      });
    },
  });

  const orderCodes = (orders.data ?? [])
    .filter(
      (row) => orderSelection === null || orderSelection.includes(row.code),
    )
    .map((row) => row.code);
  const vehicleCodes = (vehicles.data ?? [])
    .filter(
      (row) => vehicleSelection === null || vehicleSelection.includes(row.code),
    )
    .map((row) => row.code);
  const validRounds = /^\d+$/.test(rounds) && Number(rounds) <= 100;
  const available =
    !orders.isError &&
    !vehicles.isError &&
    orderCodes.length > 0 &&
    vehicleCodes.length > 0;

  return (
    <Screen>
      <Label size="title">{t("newOptimization")}</Label>
      <Label size="subtle">{t("plannerIntro")}</Label>
      <Panel>
        <Label size="section">{t("solver")}</Label>
        <View accessibilityRole="radiogroup">
          {(["local", "validate", "google"] as const).map((value) => (
            <Choice
              key={value}
              role="radio"
              label={t(
                {
                  local: "localSolver",
                  validate: "googleValidate",
                  google: "googleSolve",
                }[value],
              )}
              checked={mode === value}
              disabled={validation.isPending || optimize.isPending}
              onChange={() => setMode(value)}
            />
          ))}
        </View>
        {mode !== "local" && (
          <Label size="subtle">{t("googleModelHint")}</Label>
        )}
      </Panel>
      {mode !== "local" && (
        <Panel>
          <Label size="section">{t("googleMap")}</Label>
          {locations.isPending && <Loading />}
          <Failure
            error={locations.error}
            retry={() => void locations.refetch()}
          />
          {locations.data && (
            <GoogleRoadMap
              data={roadMapData(
                locations.data,
                [],
                (orders.data ?? []).filter((o) => orderCodes.includes(o.code)),
              )}
            />
          )}
        </Panel>
      )}
      <Failure
        error={orders.error ?? vehicles.error}
        retry={() => {
          void orders.refetch();
          void vehicles.refetch();
        }}
      />
      {(orders.isPending || vehicles.isPending) && <Loading />}
      {orders.data && (
        <Selection
          title={t("transportOrders")}
          emptyHint={t("addOrderHint")}
          disabled={validation.isPending || optimize.isPending}
          selection={orderSelection}
          onChange={setOrderSelection}
          options={orders.data.map((order) => ({
            code: order.code,
            label:
              order.code +
              " · " +
              order.machineCode +
              " · " +
              order.pickupLocationCode +
              " → " +
              order.deliveryLocationCode,
          }))}
        />
      )}
      {vehicles.data && (
        <Selection
          title={t("vehicles")}
          emptyHint={t("addVehicleHint")}
          disabled={validation.isPending || optimize.isPending}
          selection={vehicleSelection}
          onChange={setVehicleSelection}
          options={vehicles.data.map((vehicle) => ({
            code: vehicle.code,
            label: vehicleName(vehicle) + " · " + kg(vehicle.maxPayloadKg),
          }))}
        />
      )}
      <Panel>
        <Label size="section">{t("plannedStart")}</Label>
        <View style={styles.row}>
          <Button
            title={t("startNow")}
            kind={custom ? "secondary" : "primary"}
            onPress={() => {
              setCustom(false);
              setPicker(undefined);
            }}
          />
          <Button
            title={t("startCustom")}
            kind={custom ? "primary" : "secondary"}
            onPress={() => setCustom(true)}
          />
        </View>
        {custom && (
          <>
            <Label>{scheduleStart(start.toISOString())}</Label>
            <Label size="subtle">
              {t("startZone", { zone: scheduleTimeZone })}
            </Label>
            <View style={styles.row}>
              <Button
                title={t("startDate")}
                onPress={() =>
                  setPicker((current) =>
                    current === "date" ? undefined : "date",
                  )
                }
              />
              <Button
                title={t("startTime")}
                onPress={() =>
                  setPicker((current) =>
                    current === "time" ? undefined : "time",
                  )
                }
              />
            </View>
            {picker && (
              <DateTimePicker
                key={picker}
                value={start}
                mode={picker}
                onChange={(_event, value) => {
                  if (Platform.OS === "android") setPicker(undefined);
                  if (value) setStart(value);
                }}
              />
            )}
          </>
        )}
        <Label size="subtle">{t("startHelp")}</Label>
      </Panel>
      {mode === "local" && (
        <Panel>
          <View style={styles.row}>
            <Button
              title={t("searchSettings")}
              onPress={() => setSettingsOpen(!settingsOpen)}
            />
            <Button
              title={t("searchHelpTitle")}
              onPress={() =>
                Alert.alert(
                  t("searchHelpTitle"),
                  [
                    t("searchAlgorithmDetails"),
                    t("searchRankingDetails"),
                    t("searchRoundsDetails", {
                      rounds: DEFAULT_SETTINGS.maxIterations,
                    }),
                    t("searchEarlyStop", {
                      limit: DEFAULT_SETTINGS.maxEvaluations,
                    }),
                  ].join("\n\n"),
                )
              }
            />
          </View>
          {settingsOpen && (
            <>
              <Field
                label={t("maxIterations")}
                keyboardType="number-pad"
                value={rounds}
                onChangeText={setRounds}
              />
              <Label size="subtle">
                {t(validRounds ? "maxIterationsHint" : "iterationsValidation")}
              </Label>
            </>
          )}
        </Panel>
      )}
      <Panel>
        <Label size="section">{t("planningRules")}</Label>
        <Label size="subtle">
          {t(mode === "local" ? "drivingRule" : "roadDrivingRule", {
            speed: DEFAULT_RULES.averageSpeedKmh,
            hours: DEFAULT_RULES.maxDrivingMinutes / 60,
          }).replace(/<\/?\w+>/g, "")}
        </Label>
        <Label size="subtle">
          {t("handlingRule", { minutes: DEFAULT_RULES.pickupMinutes }).replace(
            /<\/?\w+>/g,
            "",
          )}
        </Label>
        <Label size="subtle">{t("sameVehicleRule")}</Label>
      </Panel>
      <Failure error={optimize.error} />
      <Failure error={validation.error} />
      <Button
        kind="primary"
        title={t(
          mode === "validate"
            ? "googleValidate"
            : mode === "google"
              ? "googleSolve"
              : optimize.isPending
                ? "optimizing"
                : "runOptimization",
        )}
        disabled={
          !available ||
          (mode === "local" && !validRounds) ||
          optimize.isPending ||
          validation.isPending
        }
        onPress={() => {
          const selection = {
            orderCodes,
            vehicleCodes,
            plannedStartAt: custom ? start.toISOString() : undefined,
          };
          if (mode === "validate") validation.mutate(selection);
          else
            optimize.mutate({
              ...selection,
              provider: mode === "google" ? "google" : "local",
              maxIterations: mode === "local" ? Number(rounds) : undefined,
            });
        }}
      />
    </Screen>
  );
}
