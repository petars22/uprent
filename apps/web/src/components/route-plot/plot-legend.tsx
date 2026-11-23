import { vehicleColor } from "@/utils/vehicle-color";
import { type PlannedRoute } from "@up-rent/shared";
import { useTranslation } from "react-i18next";

export function PlotLegend({ routes }: { routes: PlannedRoute[] }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
      <span className="flex items-center gap-2">
        <span className="size-2.5 rounded-[2px] bg-foreground" />
        {t("base")}
      </span>
      {routes.map((route, index) => (
        <span className="flex items-center gap-2" key={route.vehicleCode}>
          <svg viewBox="0 0 24 8" width="24" height="8" aria-hidden>
            <path
              d="M0 4H24"
              stroke={vehicleColor(index)}
              strokeWidth="3"
              strokeDasharray={index % 2 ? "6 4" : undefined}
            />
          </svg>
          {t("truckName", { code: route.vehicleCode })}
        </span>
      ))}
    </div>
  );
}
