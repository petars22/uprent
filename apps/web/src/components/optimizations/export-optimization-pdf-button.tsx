import { errorMessage } from "@/api/errors";
import { ApiFailure } from "@/api/http-client";
import { runQuery } from "@/api/optimizations";
import { date } from "@/utils/format";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { RunSummary, SavedRun } from "@up-rent/shared";
import { App, Button, type ButtonProps } from "antd";
import { FileDown } from "lucide-react";
import { useTranslation } from "react-i18next";

export function ExportOptimizationPdfButton({
  run,
  preview = false,
  size,
}: {
  run: RunSummary | SavedRun;
  preview?: boolean;
  size?: ButtonProps["size"];
}) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const { notification } = App.useApp();
  const exportPdf = useMutation({
    async mutationFn() {
      const details =
        "input" in run ? run : await client.fetchQuery(runQuery(run.id));
      const { downloadOptimizationPdf } =
        await import("@/utils/optimization-pdf/download");
      await downloadOptimizationPdf(details, preview);
    },
    onError(error) {
      notification.error({
        title: t("pdfExportFailed"),
        description:
          error instanceof ApiFailure ? errorMessage(error) : undefined,
      });
    },
  });

  return (
    <Button
      size={size}
      icon={<FileDown size={16} aria-hidden />}
      loading={exportPdf.isPending}
      aria-label={
        "input" in run
          ? undefined
          : t("exportPdfForPlan", { name: run.name || date(run.createdAt) })
      }
      onClick={() => exportPdf.mutate()}
    >
      {t("exportPdf")}
    </Button>
  );
}
