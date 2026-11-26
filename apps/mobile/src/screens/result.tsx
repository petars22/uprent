import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  GOOGLE_ALGORITHM,
  saveOptimizationSchema,
  type SavedRun,
} from "@up-rent/shared";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, View } from "react-native";
import { RouteMap } from "@/components/route-map";
import { GoogleRoadMap } from "@/components/google-road-map";
import { roadMapData } from "@up-rent/shared/road-map";
import { trafficReport } from "@/lib/format";
import { routeColors } from "@up-rent/shared/vehicle-color";
import { LocationVisits, VehicleRoute } from "@/components/route-stops";
import {
  Button,
  Failure,
  Field,
  Label,
  Loading,
  Panel,
  Screen,
  styles,
} from "@/components/ui";
import { catalog, optimizations } from "@/lib/api";
import {
  count,
  date,
  duration,
  km,
  percent,
  scheduleStart,
  scheduleTimeZone,
} from "@/lib/format";
import { shareOptimization } from "@/lib/pdf";
import { unassignedReason } from "@/lib/run-details";
import { GoogleResponse } from "@/components/google-response";

export default function ResultScreen() {
  const { id, preview } = useLocalSearchParams<{
    id: string;
    preview?: string;
  }>();
  const { t } = useTranslation();
  const unsaved = preview === "1";
  const query = useQuery({
    ...(unsaved
      ? optimizations.previewQuery(id ?? "")
      : optimizations.runQuery(id ?? "")),
    enabled: !!id,
  });
  if (!id)
    return (
      <Screen>
        <Label>{t("requestFailed")}</Label>
      </Screen>
    );
  if (query.isPending)
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  if (query.isError)
    return (
      <Screen>
        <Failure error={query.error} retry={() => void query.refetch()} />
      </Screen>
    );
  return <Result key={query.data.id} run={query.data} preview={unsaved} />;
}

function Result({ run, preview }: { run: SavedRun; preview: boolean }) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const currentVehicles = useQuery(catalog.vehiclesQuery);
  const [location, setLocation] = useState(
    () =>
      run.input.locations.find((item) => item.isBase)?.code ??
      run.input.locations[0]?.code,
  );
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const [name, setName] = useState(run.name ?? "");
  const nameValid = saveOptimizationSchema.safeParse({ name }).success;
  const save = useMutation({
    mutationFn: optimizations.savePreview,
    onSuccess: async (saved) => {
      client.setQueryData(optimizations.runQuery(saved.id).queryKey, saved);
      await client.invalidateQueries({
        queryKey: optimizations.historyQuery.queryKey,
      });
      Alert.alert(t("optimizationSaved"), t("savedInHistory"));
      router.replace({ pathname: "/result", params: { id: saved.id } });
    },
  });
  const rerun = useMutation({
    mutationFn: () =>
      optimizations.createPreview({
        ...run.settings,
        provider: run.algorithm === GOOGLE_ALGORITHM ? "google" : "local",
        orderCodes: run.input.orders.map((item) => item.code),
        vehicleCodes: run.input.vehicles.map((item) => item.code),
        plannedStartAt: run.plannedStartAt ?? undefined,
      }),
    onSuccess: (next) => {
      client.setQueryData(optimizations.previewQuery(next.id).queryKey, next);
      router.replace({
        pathname: "/result",
        params: { id: next.id, preview: "1" },
      });
    },
  });
  const share = useMutation({
    mutationFn: () => shareOptimization(run),
    onError: () => Alert.alert(t("pdfExportFailed")),
  });
  const isSending = save.isPending || rerun.isPending;
  const { diagnostics } = run;
  const traffic = trafficReport(run);
  const googleResponse =
    "googleResponse" in run ? run.googleResponse : undefined;
  const road =
    run.algorithm === GOOGLE_ALGORITHM &&
    run.input.locations.some((l) => l.isBase && l.latitude != null);
  const colors = routeColors(run.routes);

  return (
    <Screen>
      <Label size="title">
        {run.name ?? t(preview ? "unsavedPreview" : "results")}
      </Label>
      <Label size="subtle">
        {date(run.createdAt)} ·{" "}
        {t(run.status === "COMPLETE" ? "completePlan" : "partialPlan")}
        {run.algorithm === GOOGLE_ALGORITHM && " · " + GOOGLE_ALGORITHM}
      </Label>
      {run.plannedStartAt && (
        <Label size="subtle">
          {t("plannedStartSummary", {
            time: scheduleStart(run.plannedStartAt),
            zone: scheduleTimeZone,
          })}
        </Label>
      )}
      {traffic && (
        <Panel>
          <Label size="section">
            {t(traffic.warning ? "trafficWarningTitle" : "trafficTitle")}
          </Label>
          {traffic.lines.map((line) => (
            <Label key={line}>{line}</Label>
          ))}
        </Panel>
      )}
      <View style={styles.row}>
        <Button
          title={t(
            rerun.isPending
              ? "optimizing"
              : run.algorithm === GOOGLE_ALGORITHM
                ? "googleSolve"
                : "rerun",
          )}
          disabled={isSending}
          onPress={() => rerun.mutate()}
        />
        <Button
          title={t("exportPdf")}
          disabled={share.isPending}
          onPress={() => share.mutate()}
        />
        {preview && (
          <Button
            title={t("save")}
            kind="primary"
            disabled={isSending}
            onPress={() => setSaveOpen(true)}
          />
        )}
      </View>
      <Failure error={rerun.error} />
      {saveOpen && (
        <Panel>
          <Field
            label={t("optimizationName")}
            value={name}
            maxLength={120}
            onChangeText={setName}
          />
          <Failure error={save.error} />
          <View style={styles.row}>
            <Button
              kind="primary"
              title={t("save")}
              disabled={isSending || !nameValid}
              onPress={() => save.mutate({ id: run.id, name: name.trim() })}
            />
            <Button
              title={t("cancel")}
              disabled={save.isPending}
              onPress={() => setSaveOpen(false)}
            />
          </View>
        </Panel>
      )}
      <Panel>
        <Label size="section">{t("optimizationSummary")}</Label>
        <Label>
          {t("totalDistance")} · {km(run.totalDistanceKm)}
        </Label>
        <Label>
          {t("completedOrders")} · {run.completedOrderCount}/
          {run.inputOrderCount}
        </Label>
        <Label size="subtle">
          {t("totalDriving")} ·{" "}
          {duration(
            run.routes.reduce(
              (total, route) => total + route.drivingMinutes,
              0,
            ),
          )}
        </Label>
        <Label size="subtle">
          {t("totalHandling")} ·{" "}
          {duration(
            run.routes.reduce(
              (total, route) => total + route.serviceMinutes,
              0,
            ),
          )}
        </Label>
      </Panel>
      {run.unassignedOrders.length > 0 && (
        <Panel>
          <Label size="section">
            {t("unassignedCount", {
              countLabel: count(run.unassignedOrders.length),
            })}
          </Label>
          {run.unassignedOrders.map((order) => (
            <Label key={order.orderCode}>
              {order.orderCode} · {unassignedReason(run, order, t)}
            </Label>
          ))}
        </Panel>
      )}
      {road ? (
        <Panel>
          <Label size="section">{t("googleMap")}</Label>
          <Label size="subtle">{t("routeMapHelp")}</Label>
          <GoogleRoadMap
            data={roadMapData(
              run.input.locations,
              run.routes,
              run.input.orders,
            )}
            onEvent={(e) => {
              if (e.type === "select") setLocation(e.code);
            }}
          />
        </Panel>
      ) : (
        <RouteMap
          locations={run.input.locations}
          routes={run.routes}
          selectedCode={location}
          onSelect={setLocation}
        />
      )}
      {location && (
        <LocationVisits code={location} run={run} geographic={road} />
      )}
      <Label size="section">{t("vehicleRoutes")}</Label>
      {run.routes.map((route) => (
        <VehicleRoute
          photoVehicle={currentVehicles.data?.find(
            ({ code }) => code === route.vehicleCode,
          )}
          key={route.vehicleCode}
          route={route}
          color={colors.get(route.vehicleCode)!}
          run={run}
          onSelect={setLocation}
        />
      ))}
      {run.algorithm !== GOOGLE_ALGORITHM && (
        <Panel>
          <Button
            title={t("searchDiagnostics")}
            onPress={() => setDiagnosticsOpen(!diagnosticsOpen)}
          />
          {diagnosticsOpen && (
            <>
              <Label>
                {t("initialPlan")} · {km(diagnostics.initialDistanceKm)} ·{" "}
                {diagnostics.initialCompletedOrderCount} {t("orders")}
              </Label>
              <Label>
                {t("bestDistance")} · {km(diagnostics.bestDistanceKm)}
              </Label>
              {diagnostics.improvementPercent !== null && (
                <Label>
                  {t("distanceSavings")} ·{" "}
                  {percent(diagnostics.improvementPercent)}
                </Label>
              )}
              <Label>
                {t("roundsStarts")} · {diagnostics.iterations}/
                {diagnostics.startsCompleted}
              </Label>
              <Label>
                {t("evaluatedInsertions")} ·{" "}
                {count(diagnostics.evaluatedCandidates)}
              </Label>
              <Button
                title={t("insertionsHelpLabel")}
                onPress={() =>
                  Alert.alert(
                    t("evaluatedInsertions"),
                    [
                      t("insertionsHelpCount", {
                        countLabel: count(diagnostics.evaluatedCandidates),
                      }),
                      t("insertionsHelpLimit", {
                        limit: count(run.settings.maxEvaluations),
                      }),
                    ].join("\n\n"),
                  )
                }
              />
              {diagnostics.evaluationBudgetReached && (
                <Label size="subtle">{t("budgetReached")}</Label>
              )}
            </>
          )}
        </Panel>
      )}
      {preview && googleResponse !== undefined && (
        <GoogleResponse body={googleResponse} />
      )}
    </Screen>
  );
}
