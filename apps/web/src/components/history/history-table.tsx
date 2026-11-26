import { ExportOptimizationPdfButton } from "@/components/optimizations/export-optimization-pdf-button";
import { RouteButton } from "@/components/route-button";
import { paths } from "@/routes/paths";
import { date, km, scheduleStart } from "@/utils/format";
import type { RunSummary } from "@up-rent/shared";
import { Space, Table, Tag } from "antd";
import { useTranslation } from "react-i18next";
import { DeleteRunButton } from "./delete-run-button";

export function HistoryTable({ runs }: { runs: RunSummary[] }) {
  const { t } = useTranslation();
  return (
    <Table<RunSummary>
      aria-label={t("savedOptimizations")}
      dataSource={runs}
      rowKey="id"
      pagination={false}
      scroll={{ x: "max-content" }}
      columns={[
        {
          title: t("optimizationName"),
          dataIndex: "name",
          render: (name: string | null) => (
            <span className="block max-w-64 break-words">
              {name || t("unnamedOptimization")}
            </span>
          ),
        },
        {
          title: t("calculationTime"),
          dataIndex: "createdAt",
          render: (iso: string) => <time dateTime={iso}>{date(iso)}</time>,
        },
        {
          title: t("plannedStart"),
          dataIndex: "plannedStartAt",
          render: (iso: RunSummary["plannedStartAt"]) =>
            iso ? <time dateTime={iso}>{scheduleStart(iso)}</time> : "—",
        },
        {
          title: t("status"),
          dataIndex: "status",
          render: (status: RunSummary["status"]) => (
            <Tag color={status === "COMPLETE" ? "success" : "warning"}>
              {status === "COMPLETE" ? t("completePlan") : t("partialPlan")}
            </Tag>
          ),
        },
        {
          title: t("completedOrders"),
          align: "right",
          render: (_, run) =>
            `${run.completedOrderCount} / ${run.inputOrderCount}`,
        },
        {
          title: t("distance"),
          dataIndex: "totalDistanceKm",
          align: "right",
          render: km,
        },
        {
          title: t("actions"),
          align: "right",
          render: (_, run) => (
            <Space>
              <RouteButton
                type="text"
                size="small"
                to={paths.run(run.id)}
                aria-label={t("openPlanAt", {
                  date: date(run.createdAt),
                })}
              >
                {t("open")}
              </RouteButton>
              <ExportOptimizationPdfButton size="small" run={run} />
              <DeleteRunButton run={run} />
            </Space>
          ),
        },
      ]}
    />
  );
}
