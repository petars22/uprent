import { historyQuery } from "@/api/optimizations";
import { EmptyState, ErrorNotice, Loading } from "@/components/feedback";
import { HistoryTable } from "@/components/history/history-table";
import { RouteButton } from "@/components/route-button";
import { paths } from "@/routes/paths";
import { useQuery } from "@tanstack/react-query";
import { Card } from "antd";
import { useTranslation } from "react-i18next";

export function HistoryRoute() {
  const { t } = useTranslation();
  const history = useQuery(historyQuery);
  return (
    <>
      <section>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          {t("historyTitle")}
        </h1>
        <p className="mt-2 text-muted-foreground">{t("historyIntro")}</p>
      </section>
      {history.isPending && <Loading />}
      {history.error && (
        <ErrorNotice
          error={history.error}
          retry={() => void history.refetch()}
        />
      )}
      {history.data && (
        <Card styles={{ body: { padding: history.data.length ? 0 : 16 } }}>
          {history.data.length ? (
            <HistoryTable runs={history.data} />
          ) : (
            <EmptyState>
              <span className="block">{t("emptyHistory")}</span>
              <RouteButton type="primary" className="mt-4" to={paths.planner}>
                {t("openPlanner")}
              </RouteButton>
            </EmptyState>
          )}
        </Card>
      )}
    </>
  );
}
