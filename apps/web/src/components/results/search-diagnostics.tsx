import { count, km, percent } from "@/utils/format";
import type { SavedRun } from "@up-rent/shared";
import { Button, Collapse, Descriptions, Tooltip } from "antd";
import { Info } from "lucide-react";
import { useTranslation } from "react-i18next";

export function SearchDiagnostics({ run }: { run: SavedRun }) {
  const { t } = useTranslation();
  const { diagnostics } = run;
  return (
    <Collapse
      items={[
        {
          key: "diagnostics",
          label: t("searchDiagnostics"),
          children: (
            <>
              <Descriptions
                size="small"
                layout="vertical"
                column={{ xs: 1, sm: 2, lg: 4 }}
                items={[
                  {
                    label: t("initialPlan"),
                    children: t("initialPlanSummary", {
                      distance: km(diagnostics.initialDistanceKm),
                      orders: count(diagnostics.initialCompletedOrderCount),
                    }),
                  },
                  {
                    label: t("bestDistance"),
                    children: km(diagnostics.bestDistanceKm),
                  },
                  {
                    label: t("distanceSavings"),
                    children:
                      diagnostics.improvementPercent === null
                        ? "—"
                        : percent(diagnostics.improvementPercent),
                  },
                  {
                    label: t("roundsStarts"),
                    children: `${count(diagnostics.iterations)} / ${count(diagnostics.startsCompleted)}`,
                  },
                  {
                    label: t("evaluatedInsertions"),
                    children: count(diagnostics.evaluatedCandidates),
                    help: (
                      <Tooltip
                        trigger={["hover", "focus"]}
                        styles={{ root: { maxWidth: 360 } }}
                        title={
                          <div className="space-y-2">
                            <p>
                              {t("insertionsHelpCount", {
                                countLabel: count(
                                  diagnostics.evaluatedCandidates,
                                ),
                              })}
                            </p>
                            <p>
                              {t("insertionsHelpLimit", {
                                limit: count(run.settings.maxEvaluations),
                              })}
                            </p>
                          </div>
                        }
                      >
                        <Button
                          type="text"
                          size="small"
                          aria-label={t("insertionsHelpLabel")}
                          icon={
                            <Info
                              className="size-4 text-emphasis"
                              aria-hidden
                            />
                          }
                        />
                      </Tooltip>
                    ),
                  },
                ].map(({ label, children, help }) => ({
                  key: label,
                  label: help ? (
                    <span className="inline-flex items-center gap-1">
                      {label}
                      {help}
                    </span>
                  ) : (
                    label
                  ),
                  children,
                }))}
              />
              {diagnostics.evaluationBudgetReached && (
                <p className="mt-4 font-medium text-amber-900 dark:text-amber-200">
                  {t("budgetReached")}
                </p>
              )}
              <p className="mt-4 text-muted-foreground">{t("searchHint")}</p>
            </>
          ),
        },
      ]}
    />
  );
}
