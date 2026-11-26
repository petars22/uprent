import { count } from "@/utils/format";
import { DEFAULT_RULES } from "@up-rent/shared";
import { Card } from "antd";
import { Clock3, Gauge, PackageCheck } from "lucide-react";
import { Trans, useTranslation } from "react-i18next";

export function PlanningRules({ road = false }: { road?: boolean }) {
  const { t } = useTranslation();
  return (
    <Card title={<h2>{t("planningRules")}</h2>}>
      <div className="space-y-4 text-sm text-muted-foreground">
        <p className="flex gap-3">
          <Gauge className="size-5 shrink-0 text-emphasis" aria-hidden />
          <span>
            <Trans
              i18nKey={road ? "roadDrivingRule" : "drivingRule"}
              values={{
                speed: count(DEFAULT_RULES.averageSpeedKmh),
                hours: count(DEFAULT_RULES.maxDrivingMinutes / 60),
              }}
              components={{
                speed: <strong className="text-foreground" />,
                limit: <strong className="text-foreground" />,
              }}
            />
          </span>
        </p>
        <p className="flex gap-3">
          <Clock3 className="size-5 shrink-0 text-emphasis" aria-hidden />
          <span>
            <Trans
              i18nKey="handlingRule"
              values={{ minutes: count(DEFAULT_RULES.pickupMinutes) }}
              components={{ limit: <strong className="text-foreground" /> }}
            />
          </span>
        </p>
        <p className="flex gap-3">
          <PackageCheck className="size-5 shrink-0 text-emphasis" aria-hidden />
          <span>{t("sameVehicleRule")}</span>
        </p>
      </div>
    </Card>
  );
}
