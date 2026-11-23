import { Metric } from "@/components/metric";
import { duration, km } from "@/utils/format";
import type { SavedRun } from "@up-rent/shared";
import { ClipboardCheck, Clock3, Gauge, Route } from "lucide-react";
import { useTranslation } from "react-i18next";

export function ResultSummary({ run }: { run: SavedRun }) {
  const { t } = useTranslation();
  const sumDriving = run.routes.reduce(
    (total, route) => total + route.drivingMinutes,
    0,
  );
  const sumService = run.routes.reduce(
    (total, route) => total + route.serviceMinutes,
    0,
  );
  return (
    <section
      aria-label={t("optimizationSummary")}
      className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4"
    >
      <Metric
        label={t("totalDistance")}
        value={km(run.totalDistanceKm)}
        icon={Route}
      />
      <Metric
        label={t("completedOrders")}
        value={`${run.completedOrderCount} / ${run.inputOrderCount}`}
        icon={ClipboardCheck}
      />
      <Metric
        label={t("totalDriving")}
        value={duration(sumDriving)}
        icon={Gauge}
      />
      <Metric
        label={t("totalHandling")}
        value={duration(sumService)}
        icon={Clock3}
      />
    </section>
  );
}
