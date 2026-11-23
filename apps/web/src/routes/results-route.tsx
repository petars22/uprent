import { previewQuery, runQuery } from "@/api/optimizations";
import { ErrorNotice, Loading } from "@/components/feedback";
import { RunResult } from "@/components/results/run-result";
import { RouteButton } from "@/components/route-button";
import { paths } from "@/routes/paths";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Navigate, useParams } from "react-router";

export function ResultsRoute({ preview = false }: { preview?: boolean }) {
  const { id } = useParams<"id">();
  return id ? (
    <ResultQuery key={id} id={id} preview={preview} />
  ) : (
    <Navigate to={paths.planner} replace />
  );
}
function ResultQuery({ id, preview }: { id: string; preview: boolean }) {
  const { t } = useTranslation();
  const query = useQuery(preview ? previewQuery(id) : runQuery(id));
  if (query.isPending) return <Loading label={t("loadingPlan")} />;
  if (!query.data)
    return (
      <>
        <ErrorNotice error={query.error!} retry={() => void query.refetch()} />
        <RouteButton to={paths.planner}>{t("openPlanner")}</RouteButton>
      </>
    );
  return <RunResult run={query.data} preview={preview} />;
}
