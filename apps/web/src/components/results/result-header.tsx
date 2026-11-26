import { errorMessage } from "@/api/errors";
import { historyQuery, runQuery, savePreview } from "@/api/optimizations";
import { ErrorNotice } from "@/components/feedback";
import { ExportOptimizationPdfButton } from "@/components/optimizations/export-optimization-pdf-button";
import { RouteButton } from "@/components/route-button";
import { useOptimizationPreview } from "@/hooks/use-optimization-preview";
import { paths } from "@/routes/paths";
import { date, scheduleStart, scheduleTimeZone } from "@/utils/format";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { SavedRun } from "@up-rent/shared";
import { GOOGLE_ALGORITHM } from "@up-rent/shared";
import { App, Button, Space, Tag } from "antd";
import {
  AlertTriangle,
  CheckCircle2,
  RotateCw,
  Route,
  Save,
} from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { SaveOptimizationDialog } from "./save-optimization-dialog";

export function ResultHeader({
  run,
  preview,
}: {
  run: SavedRun;
  preview: boolean;
}) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const navigate = useNavigate();
  const { notification } = App.useApp();
  const [saveOpen, setSaveOpen] = useState(false);
  const rerun = useOptimizationPreview();
  const save = useMutation({
    mutationFn: savePreview,
    onSuccess(saved) {
      setSaveOpen(false);
      notification.success({
        key: "save-optimization",
        title: t("optimizationSaved"),
        description: t("savedInHistory"),
      });
      client.setQueryData(runQuery(saved.id).queryKey, saved);
      void client.invalidateQueries({ queryKey: historyQuery.queryKey });
      void navigate(paths.run(saved.id), { replace: true });
    },
    onError(error) {
      notification.error({
        key: "save-optimization",
        title: t("saveFailed"),
        description: errorMessage(error),
        duration: 0,
      });
    },
  });
  const orderCodes = run.input.orders.map(({ code }) => code);
  const vehicleCodes = run.input.vehicles.map(({ code }) => code);
  const startAt = run.plannedStartAt ?? null;
  const busy = save.isPending || rerun.isPending;
  const google = run.algorithm === GOOGLE_ALGORITHM;
  const complete = run.status === "COMPLETE";
  return (
    <>
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Tag
            className="mb-3"
            color={complete ? "success" : "warning"}
            icon={
              complete ? (
                <CheckCircle2 size={13} aria-hidden />
              ) : (
                <AlertTriangle size={13} aria-hidden />
              )
            }
          >
            {complete ? t("completePlan") : t("partialPlan")}
          </Tag>
          <h1 className="text-3xl font-bold tracking-tight break-words sm:text-4xl">
            {run.name ?? t("results")}
          </h1>
          <p className="mt-2 text-muted-foreground">
            {preview ? t("unsavedPreview") : t("savedPlan")} ·{" "}
            <time dateTime={run.createdAt}>{date(run.createdAt)}</time>
            {google && " · " + GOOGLE_ALGORITHM}
          </p>
          {startAt && (
            <p className="mt-1 text-muted-foreground">
              {t("plannedStartSummary", {
                time: scheduleStart(startAt),
                zone: scheduleTimeZone,
              })}
            </p>
          )}
        </div>
        <Space wrap>
          <RouteButton
            type="text"
            to={paths.planner}
            icon={<Route size={16} aria-hidden />}
          >
            {t("newOptimization")}
          </RouteButton>
          <Button
            disabled={busy || !orderCodes.length}
            loading={rerun.isPending}
            icon={<RotateCw size={16} aria-hidden />}
            onClick={() =>
              rerun.mutate({
                ...run.settings,
                provider: google ? "google" : "local",
                orderCodes,
                vehicleCodes,
                plannedStartAt: startAt ?? undefined,
              })
            }
          >
            {t(google ? "googleSolve" : "rerun")}
          </Button>
          <ExportOptimizationPdfButton run={run} preview={preview} />
          {preview && (
            <Button
              type="primary"
              disabled={busy}
              loading={save.isPending}
              icon={<Save size={16} aria-hidden />}
              onClick={() => setSaveOpen(true)}
            >
              {t("save")}
            </Button>
          )}
        </Space>
      </section>
      {preview && (
        <SaveOptimizationDialog
          open={saveOpen}
          pending={save.isPending}
          onClose={() => setSaveOpen(false)}
          onSave={(name) => save.mutate({ id: run.id, name })}
        />
      )}
      {rerun.error && <ErrorNotice error={rerun.error} />}
    </>
  );
}
