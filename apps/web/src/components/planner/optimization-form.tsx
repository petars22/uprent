import { ErrorNotice } from "@/components/feedback";
import { useOptimizationPreview } from "@/hooks/use-optimization-preview";
import { count, kg, vehicleName } from "@/utils/format";
import { combinePlannedStart } from "@/utils/planned-start";
import { selectedCodes } from "@/utils/selected-codes";
import {
  DEFAULT_SETTINGS,
  type OrderDetails,
  type Vehicle,
} from "@up-rent/shared";
import { App, Button, Card, Form, Select } from "antd";
import { validateGoogle } from "@/api/optimizations";
import { useMutation, useQuery } from "@tanstack/react-query";
import { locationsQuery } from "@/api/catalog";
import { GoogleRoadMap } from "@/components/google-road-map";
import { roadMapData } from "@up-rent/shared/road-map";
import type { Dayjs } from "dayjs";
import { Route } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { PlannedStartField } from "./planned-start-field";
import { PlanningRules } from "./planning-rules";
import { SearchSettings } from "./search-settings";
import { SelectionList } from "./selection-list";

export function OptimizationForm({
  orders,
  vehicles,
  blocked,
}: {
  orders?: OrderDetails[];
  vehicles?: Vehicle[];
  blocked: boolean;
}) {
  const { t } = useTranslation();
  const [customStart, setCustomStart] = useState(false);
  const [orderSelection, setOrderSelection] = useState<string[] | null>(null);
  const [vehicleSelection, setVehicleSelection] = useState<string[] | null>(
    null,
  );
  const mutation = useOptimizationPreview();
  const [mode, setMode] = useState("local");
  const locations = useQuery({ ...locationsQuery, enabled: mode !== "local" });
  const { message } = App.useApp();
  const validation = useMutation({
    mutationFn: validateGoogle,
    onSuccess: () => {
      void message.success(t("googleValid"));
    },
  });
  const orderCodes = selectedCodes(orders ?? [], orderSelection);
  const vehicleCodes = selectedCodes(vehicles ?? [], vehicleSelection);
  const canRun =
    !blocked &&
    orderCodes.length > 0 &&
    vehicleCodes.length > 0 &&
    !mutation.isPending &&
    !validation.isPending;

  return (
    <>
      {(mutation.error || validation.error) && (
        <div className="mb-5 grid gap-3">
          {mutation.error && <ErrorNotice error={mutation.error} />}
          {validation.error && <ErrorNotice error={validation.error} />}
        </div>
      )}
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <Card title={<h2>{t("newOptimization")}</h2>}>
          <p className="mb-4 text-muted-foreground">
            {orders && vehicles
              ? t("plannerCounts", {
                  orders: count(orders.length),
                  vehicles: count(vehicles.length),
                })
              : t("plannerDataHint")}
          </p>
          <Form<{
            maxIterations: number;
            plannedDate?: Dayjs;
            plannedTime?: Dayjs;
          }>
            layout="vertical"
            style={{ display: "grid", gap: 16 }}
            initialValues={{ maxIterations: DEFAULT_SETTINGS.maxIterations }}
            onFinish={({ maxIterations, plannedDate, plannedTime }) => {
              if (!canRun) return;
              const plannedStartAt =
                customStart && plannedDate && plannedTime
                  ? combinePlannedStart(plannedDate, plannedTime)
                  : undefined;
              if (customStart && !plannedStartAt) return;
              if (mode === "validate") {
                validation.mutate({ orderCodes, vehicleCodes, plannedStartAt });
                return;
              }
              mutation.mutate({
                provider: mode === "google" ? "google" : "local",
                maxIterations,
                orderCodes,
                vehicleCodes,
                plannedStartAt,
              });
            }}
          >
            {orders && (
              <SelectionList
                label={t("transportOrders")}
                empty={t("addOrderHint")}
                items={orders.map((order) => ({
                  code: order.code,
                  description: `${order.machineCode} · ${order.pickupLocationCode} → ${order.deliveryLocationCode}`,
                }))}
                selected={orderCodes}
                disabled={mutation.isPending}
                onChange={setOrderSelection}
              />
            )}
            {vehicles && (
              <SelectionList
                label={t("vehicles")}
                empty={t("addVehicleHint")}
                items={vehicles.map((vehicle) => ({
                  code: vehicle.code,
                  description: `${vehicleName(vehicle)} · ${kg(vehicle.maxPayloadKg)}`,
                }))}
                selected={vehicleCodes}
                disabled={mutation.isPending}
                onChange={setVehicleSelection}
              />
            )}
            <PlannedStartField
              customStart={customStart}
              onCustomStartChange={setCustomStart}
              disabled={mutation.isPending}
            />
            <Form.Item label={t("solver")}>
              <Select
                aria-label={t("solver")}
                value={mode}
                disabled={mutation.isPending || validation.isPending}
                onChange={setMode}
                options={[
                  { value: "local", label: t("localSolver") },
                  { value: "validate", label: t("googleValidate") },
                  { value: "google", label: t("googleSolve") },
                ]}
              />
            </Form.Item>
            {mode === "local" ? (
              <SearchSettings />
            ) : (
              <>
                <p>{t("googleModelHint")}</p>
                <GoogleRoadMap
                  data={roadMapData(
                    locations.data ?? [],
                    [],
                    (orders ?? []).filter((o) => orderCodes.includes(o.code)),
                  )}
                />
              </>
            )}
            <Button
              type="primary"
              htmlType="submit"
              size="large"
              disabled={!canRun}
              loading={mutation.isPending}
              icon={<Route size={17} aria-hidden />}
            >
              {mode === "validate"
                ? t("googleValidate")
                : mode === "google"
                  ? t("googleSolve")
                  : mutation.isPending
                    ? t("optimizing")
                    : t("runOptimization")}
            </Button>
            {mutation.isPending && (
              <p role="status" className="text-sm text-muted-foreground">
                {t("validatingRoutes")}
              </p>
            )}
          </Form>
        </Card>
        <PlanningRules road={mode !== "local"} />
      </div>
    </>
  );
}
