import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { FormEvent } from "react";
import {
  Clock3,
  Gauge,
  LoaderCircle,
  PackageCheck,
  Route,
  Settings2,
} from "lucide-react";
import { DEFAULT_RULES, DEFAULT_SETTINGS } from "@up-rent/shared";
import { ErrorNotice, Loading } from "@/components/feedback";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  createRun,
  historyQuery,
  ordersQuery,
  runQuery,
  vehiclesQuery,
} from "@/lib/api";

export function Planner() {
  const queryClient = useQueryClient();
  const orders = useQuery(ordersQuery);
  const vehicles = useQuery(vehiclesQuery);
  const mutation = useMutation({
    mutationFn: createRun,
    onSuccess(run) {
      queryClient.setQueryData(runQuery(run.id).queryKey, run);
      void queryClient.invalidateQueries({ queryKey: historyQuery.queryKey });
      window.location.hash = `/planer/${run.id}`;
      window.scrollTo(0, 0);
    },
  });
  const error = orders.error ?? vehicles.error;
  const loading = orders.isPending || vehicles.isPending;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mutation.isPending) return;
    const values = new FormData(event.currentTarget);
    mutation.mutate({
      maxIterations: Number(values.get("maxIterations")),
    });
  }

  return (
    <>
      <section>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          Planer ruta
        </h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Pronađite plan koji izvršava što više naloga uz najmanju ukupnu
          kilometražu koju pretraga pronađe.
        </p>
      </section>
      {error && (
        <ErrorNotice
          error={error}
          retry={() => {
            void orders.refetch();
            void vehicles.refetch();
          }}
        />
      )}
      {loading && !error && <Loading />}
      {mutation.error && <ErrorNotice error={mutation.error} />}
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <Card className="gap-4 shadow-none">
          <CardHeader>
            <CardTitle>
              <h2 className="text-lg">Nova optimizacija</h2>
            </CardTitle>
            <CardDescription>
              {orders.data && vehicles.data
                ? `Broj naloga: ${orders.data.length} · Broj vozila: ${vehicles.data.length}`
                : "Optimizacija koristi trenutačne naloge i vozila iz baze podataka."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={submit} className="space-y-4">
              <details className="group rounded-lg border bg-[#f8faff] px-4 py-3">
                <summary className="cursor-pointer text-sm font-semibold">
                  <Settings2
                    className="mr-2 inline size-4 text-primary"
                    aria-hidden
                  />{" "}
                  Postavke pretrage
                </summary>
                <div className="mt-4 space-y-2">
                  <Label htmlFor="iterations">
                    Najviše krugova poboljšanja
                  </Label>
                  <Input
                    id="iterations"
                    name="maxIterations"
                    type="number"
                    min="0"
                    max="100"
                    step="1"
                    required
                    defaultValue={DEFAULT_SETTINGS.maxIterations}
                    className="w-28"
                    aria-describedby="iterations-help"
                  />
                  <p
                    id="iterations-help"
                    className="text-sm text-muted-foreground"
                  >
                    Planer može stati ranije ako više ne nalazi bolji raspored.
                  </p>
                </div>
              </details>
              <Button
                type="submit"
                size="lg"
                disabled={loading || Boolean(error) || mutation.isPending}
                aria-busy={mutation.isPending}
              >
                {mutation.isPending ? (
                  <LoaderCircle aria-hidden className="animate-spin" />
                ) : (
                  <Route aria-hidden />
                )}
                {mutation.isPending
                  ? "Optimizacija u tijeku…"
                  : "Pokreni optimizaciju"}
              </Button>
              {mutation.isPending && (
                <p role="status" className="text-sm text-muted-foreground">
                  Izračun i provjera izvedivosti ruta su u tijeku.
                </p>
              )}
            </form>
          </CardContent>
        </Card>
        <Card className="gap-4 shadow-none">
          <CardHeader>
            <CardTitle>
              <h2 className="text-lg">Pravila planiranja</h2>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-muted-foreground">
            <p className="flex gap-3">
              <Gauge className="size-5 shrink-0 text-primary" aria-hidden />
              <span>
                <strong className="text-foreground">
                  {DEFAULT_RULES.averageSpeedKmh} km/h
                </strong>{" "}
                prosječna brzina, uz najviše{" "}
                <strong className="text-foreground">9 h vožnje</strong> po
                vozilu s povratkom u bazu.
              </span>
            </p>
            <p className="flex gap-3">
              <Clock3 className="size-5 shrink-0 text-primary" aria-hidden />
              <span>
                <strong className="text-foreground">
                  {DEFAULT_RULES.pickupMinutes} min po radnji
                </strong>{" "}
                utovara ili istovara. Radnje se dodaju ukupnom vremenu rada.
              </span>
            </p>
            <p className="flex gap-3">
              <PackageCheck
                className="size-5 shrink-0 text-primary"
                aria-hidden
              />
              <span>
                Isto vozilo preuzima i isporučuje stroj. Nosivost i broj
                strojeva provjeravaju se nakon svake radnje.
              </span>
            </p>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
