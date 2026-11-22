import { useQuery } from "@tanstack/react-query";
import type {
  Location,
  PlannedRoute,
  SavedRun,
  Vehicle,
} from "@up-rent/shared";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  Gauge,
  MapPin,
  Route,
  Truck,
} from "lucide-react";
import { useState } from "react";
import { ErrorNotice, Loading } from "@/components/feedback";
import { Metric } from "@/components/metric";
import { RoutePlot } from "@/components/route-plot";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { runQuery } from "@/lib/api";
import { count, date, kg, km, minutes, percent } from "@/lib/format";
import { cn } from "@/lib/utils";

export function Results({ id }: { id: string }) {
  const query = useQuery(runQuery(id));
  if (query.isPending) return <Loading label="Učitavanje spremljenog plana…" />;
  if (!query.data)
    return (
      <ErrorNotice error={query.error!} retry={() => void query.refetch()} />
    );
  return <RunResult run={query.data} />;
}

function RunResult({ run }: { run: SavedRun }) {
  const base = run.input.locations.find((location) => location.isBase);
  const [selected, setSelected] = useState(base?.code);
  const selectedLocation = run.input.locations.find(
    (location) => location.code === selected,
  );
  const orders = new Map(
    run.input.orders.map((order) => [order.code, order.machineCode]),
  );
  const vehicles = new Map(
    run.input.vehicles.map((vehicle) => [vehicle.code, vehicle]),
  );
  const sumDriving = run.routes.reduce(
    (total, route) => total + route.drivingMinutes,
    0,
  );
  const sumService = run.routes.reduce(
    (total, route) => total + route.serviceMinutes,
    0,
  );
  const complete = run.status === "COMPLETE";
  const diagnostics = run.diagnostics;

  return (
    <>
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Badge
            className={
              complete
                ? "mb-3 bg-emerald-50 text-emerald-800"
                : "mb-3 bg-amber-100 text-amber-900"
            }
          >
            {complete ? (
              <CheckCircle2 aria-hidden />
            ) : (
              <AlertTriangle aria-hidden />
            )}
            {complete ? "Potpuni plan" : "Djelomični plan"}
          </Badge>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Rezultati optimizacije
          </h1>
          <p className="mt-2 text-muted-foreground">
            Najbolje pronađeno rješenje ·{" "}
            <time dateTime={run.createdAt}>{date(run.createdAt)}</time>
          </p>
        </div>
        <Button asChild variant="outline" size="lg">
          <a href="#/planer">
            <Route aria-hidden /> Nova optimizacija
          </a>
        </Button>
      </section>

      <section
        aria-label="Sažetak optimizacije"
        className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4"
      >
        <Metric
          label="Ukupna udaljenost"
          value={km(run.totalDistanceKm)}
          icon={Route}
        />
        <Metric
          label="Izvršeni nalozi"
          value={`${run.completedOrderCount} / ${run.inputOrderCount}`}
          icon={ClipboardCheck}
        />
        <Metric
          label="Ukupno vožnja"
          value={minutes(sumDriving)}
          icon={Gauge}
        />
        <Metric
          label="Ukupno utovar i istovar"
          value={minutes(sumService)}
          icon={Clock3}
        />
      </section>

      {!!run.unassignedOrders.length && (
        <Alert className="border-amber-200 bg-amber-50 text-amber-950">
          <AlertTriangle aria-hidden />
          <AlertTitle>
            Nedodijeljeni nalozi ({run.unassignedOrders.length})
          </AlertTitle>
          <AlertDescription className="text-amber-950">
            <ul className="list-disc space-y-1 pl-4">
              {run.unassignedOrders.map((order) => (
                <li key={order.orderCode}>
                  <strong>{order.orderCode}</strong> · {order.explanation}
                </li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}

      <Card className="gap-4 shadow-none">
        <CardHeader>
          <CardTitle>
            <h2 className="text-lg">2D prikaz ruta</h2>
          </CardTitle>
          <CardDescription>
            Odaberite lokaciju za pregled svih stajanja na toj točki.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid min-w-0 items-start gap-4 px-4 sm:px-6 xl:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)]">
          <RoutePlot
            locations={run.input.locations}
            routes={run.routes}
            selected={selected}
            onSelect={setSelected}
          />
          {selectedLocation && (
            <LocationDetail
              location={selectedLocation}
              routes={run.routes}
              vehicles={vehicles}
            />
          )}
        </CardContent>
      </Card>

      <section aria-label="Rute vozila" className="space-y-5">
        {run.routes.map((route, index) => (
          <VehicleRoute
            key={route.vehicleCode}
            route={route}
            vehicle={vehicles.get(route.vehicleCode)}
            orders={orders}
            selected={selected}
            onSelect={setSelected}
            alternate={index % 2 === 1}
          />
        ))}
      </section>

      <details className="rounded-xl border bg-card p-5 text-sm">
        <summary className="cursor-pointer font-semibold">
          Dijagnostika pretrage
        </summary>
        <dl className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="text-muted-foreground">Početno rješenje</dt>
            <dd className="font-semibold">
              {km(diagnostics.initialDistanceKm)} ·{" "}
              {diagnostics.initialCompletedOrderCount} naloga
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Najbolja udaljenost</dt>
            <dd className="font-semibold">{km(diagnostics.bestDistanceKm)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Ušteda udaljenosti</dt>
            <dd className="font-semibold">
              {diagnostics.improvementPercent === null
                ? "—"
                : percent(diagnostics.improvementPercent)}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">
              Krugovi poboljšanja / početni pokušaji
            </dt>
            <dd className="font-semibold">
              {diagnostics.iterations} / {diagnostics.startsCompleted}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Ispitani umetci</dt>
            <dd className="font-semibold">
              {count(diagnostics.evaluatedCandidates)}
            </dd>
          </div>
        </dl>
        {diagnostics.evaluationBudgetReached && (
          <p className="mt-4 font-medium text-amber-900">
            Dosegnut je zadani broj provjera kandidata.
          </p>
        )}
        <p className="mt-4 text-muted-foreground">
          Heuristička pretraga može pronaći različita rješenja s drugim
          postavkama.
        </p>
      </details>
    </>
  );
}

function LocationDetail({
  location,
  routes,
  vehicles,
}: {
  location: Location;
  routes: PlannedRoute[];
  vehicles: Map<string, Vehicle>;
}) {
  const visits = routes.flatMap((route) =>
    route.stops
      .filter((stop) => stop.locationCode === location.code)
      .map((stop) => ({ route, stop })),
  );
  return (
    <div
      aria-live="polite"
      className="rounded-lg border bg-[#f8faff] p-4 text-sm"
    >
      <h3 className="flex items-center gap-2 text-base font-semibold">
        <MapPin aria-hidden className="size-4 text-primary" /> {location.code} ·{" "}
        {location.name}
      </h3>
      <p className="mt-1 text-muted-foreground">
        X {location.xKm} km · Y {location.yKm} km
      </p>
      {visits.length ? (
        <ul className="mt-3 divide-y">
          {visits.map(({ route, stop }) => (
            <li
              className="py-2 first:pt-0 last:pb-0"
              key={`${route.vehicleCode}-${stop.sequence}`}
            >
              <p className="font-medium">
                {vehicles.get(route.vehicleCode)?.name ?? route.vehicleCode} ·
                Stajanje {stop.sequence}
              </p>
              <p className="text-muted-foreground">
                {minutes(stop.arrivalMinutes)} dolazak · {stop.actions.length}{" "}
                radnji
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-muted-foreground">Nema planiranih stajanja.</p>
      )}
    </div>
  );
}

function VehicleRoute({
  route,
  vehicle,
  orders,
  selected,
  onSelect,
  alternate,
}: {
  route: PlannedRoute;
  vehicle?: Vehicle;
  orders: Map<string, string>;
  selected?: string;
  onSelect: (code: string) => void;
  alternate: boolean;
}) {
  const name = vehicle?.name ?? route.vehicleCode;
  const quantities = [
    ["Udaljenost", km(route.totalDistanceKm)],
    ["Vožnja", minutes(route.drivingMinutes)],
    ["Utovar i istovar", minutes(route.serviceMinutes)],
    ["Ukupno vrijeme rada", minutes(route.elapsedMinutes)],
    ["Izvršeni nalozi", count(route.completedOrderCount)],
  ];

  return (
    <Card className="min-w-0 gap-4 overflow-hidden pb-0 shadow-none">
      <CardHeader className="px-4 sm:px-6">
        <CardTitle>
          <h2 className="flex items-center gap-2.5 text-lg">
            <Truck
              aria-hidden
              className={cn(
                "size-5",
                alternate ? "text-truck-b" : "text-truck-a",
              )}
            />
            {name}
          </h2>
        </CardTitle>
        {vehicle && (
          <CardDescription>
            Nosivost {kg(vehicle.maxPayloadKg)} · Najviše{" "}
            {vehicle.maxMachineCount} stroja
          </CardDescription>
        )}
        {!route.completedOrderCount && (
          <CardDescription>Vozilo ostaje u bazi.</CardDescription>
        )}
      </CardHeader>
      <CardContent className="space-y-4 px-0">
        <dl className="mx-4 grid grid-cols-2 gap-4 rounded-lg border bg-[#f8faff] p-4 sm:mx-6 sm:grid-cols-3 xl:grid-cols-5">
          {quantities.map(([label, value]) => (
            <div key={label} className="min-w-0 text-sm">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="mt-0.5 font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        <Table aria-label={`${name} – stajanja i radnje`}>
          <TableHeader>
            <TableRow className="bg-muted/35">
              <TableHead className="pl-4 sm:pl-6">Stajanje</TableHead>
              <TableHead>Radnja</TableHead>
              <TableHead>Nalog / stroj</TableHead>
              <TableHead>Teret nakon radnje</TableHead>
              <TableHead>Strojeva</TableHead>
              <TableHead>Dionica</TableHead>
              <TableHead>Od polaska</TableHead>
              <TableHead className="pr-4 sm:pr-6">Dolazak / odlazak</TableHead>
            </TableRow>
          </TableHeader>
          {route.stops.map((stop) => {
            const actions = stop.actions.length ? stop.actions : [null];
            return (
              <TableBody
                key={stop.sequence}
                className={cn(
                  "border-b last:border-0",
                  selected === stop.locationCode && "bg-blue-50/60",
                )}
              >
                {actions.map((action, index) => (
                  <TableRow
                    key={action?.sequence ?? "idle"}
                    className="border-border/70"
                  >
                    {!index && (
                      <TableCell
                        rowSpan={actions.length}
                        className="pl-4 align-top sm:pl-6"
                      >
                        <button
                          type="button"
                          aria-pressed={selected === stop.locationCode}
                          onClick={() => onSelect(stop.locationCode)}
                          className="rounded-sm font-semibold text-primary underline-offset-4 hover:underline"
                          aria-label={`${name}, stajanje ${stop.sequence}, lokacija ${stop.locationCode}`}
                        >
                          <span className="mr-2 text-xs text-muted-foreground">
                            {stop.sequence}.
                          </span>
                          {stop.locationCode}
                        </button>
                      </TableCell>
                    )}
                    <TableCell>
                      {action ? (
                        <Badge
                          variant="outline"
                          className={
                            action.actionType === "PICKUP"
                              ? "border-blue-200 bg-blue-50 text-blue-900"
                              : "border-teal-200 bg-teal-50 text-teal-900"
                          }
                        >
                          {action.actionType === "PICKUP"
                            ? "Utovar"
                            : "Istovar"}
                        </Badge>
                      ) : (
                        <span className="text-muted-foreground">
                          {route.stops.length === 1
                            ? "Mirovanje u bazi"
                            : stop.sequence === 1
                              ? "Polazak"
                              : "Povratak"}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      {action
                        ? `${action.orderCode} · ${orders.get(action.orderCode) ?? ""}`
                        : "—"}
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {action ? kg(action.loadKgAfter) : "—"}
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {action?.machineCountAfter ?? "—"}
                    </TableCell>
                    {!index && (
                      <>
                        <TableCell
                          rowSpan={actions.length}
                          className="align-top tabular-nums"
                        >
                          {km(stop.distanceFromPreviousKm)}
                        </TableCell>
                        <TableCell
                          rowSpan={actions.length}
                          className="align-top tabular-nums"
                        >
                          {km(stop.cumulativeDistanceKm)}
                        </TableCell>
                        <TableCell
                          rowSpan={actions.length}
                          className="pr-4 align-top tabular-nums sm:pr-6"
                        >
                          {minutes(stop.arrivalMinutes)} /{" "}
                          {minutes(stop.departureMinutes)}
                        </TableCell>
                      </>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            );
          })}
        </Table>
      </CardContent>
    </Card>
  );
}
