import { ordersQuery, vehiclesQuery } from "@/api/catalog";
import { ErrorNotice, Loading } from "@/components/feedback";
import { OptimizationForm } from "@/components/planner/optimization-form";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

export function PlannerRoute() {
  const { t } = useTranslation();
  const orders = useQuery(ordersQuery);
  const vehicles = useQuery(vehiclesQuery);
  const error = orders.error ?? vehicles.error;
  const loading = orders.isPending || vehicles.isPending;

  return (
    <>
      <section>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          {t("planner")}
        </h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          {t("plannerIntro")}
        </p>
      </section>
      {error && (
        <div className="mb-5">
          <ErrorNotice
            error={error}
            retry={() => {
              void orders.refetch();
              void vehicles.refetch();
            }}
          />
        </div>
      )}
      {loading && !error && <Loading />}
      <OptimizationForm
        orders={orders.data}
        vehicles={vehicles.data}
        blocked={loading || Boolean(error)}
      />
    </>
  );
}
