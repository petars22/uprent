import {
  locationsQuery,
  machinesQuery,
  ordersQuery,
  vehiclesQuery,
} from "@/api/catalog";
import { CatalogOverview } from "@/components/catalog/catalog-overview";
import { ErrorNotice, Loading } from "@/components/feedback";
import { RouteButton } from "@/components/route-button";
import { paths } from "@/routes/paths";
import { useQuery } from "@tanstack/react-query";
import { Route } from "lucide-react";
import { useTranslation } from "react-i18next";

export function DashboardRoute() {
  const { t } = useTranslation();
  const vehicles = useQuery(vehiclesQuery);
  const machines = useQuery(machinesQuery);
  const locations = useQuery(locationsQuery);
  const orders = useQuery(ordersQuery);
  const requests = [vehicles, machines, locations, orders];
  const failed = requests.find((query) => query.isError);

  return (
    <>
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl leading-tight font-bold tracking-tight sm:text-4xl">
            {t("dashboardTitle")}
          </h1>
          <p className="mt-2 max-w-xl text-muted-foreground">
            {t("dashboardIntro")}
          </p>
        </div>
        <RouteButton
          type="primary"
          size="large"
          to={paths.planner}
          icon={<Route size={16} aria-hidden />}
        >
          {t("planner")}
        </RouteButton>
      </section>
      {failed && (
        <ErrorNotice
          error={failed.error!}
          retry={() => {
            for (const query of requests) void query.refetch();
          }}
        />
      )}
      {!failed && requests.some((query) => query.isPending) && <Loading />}
      {vehicles.data && machines.data && locations.data && orders.data && (
        <CatalogOverview
          vehicles={vehicles.data}
          machines={machines.data}
          locations={locations.data}
          orders={orders.data}
        />
      )}
    </>
  );
}
