import { useQuery } from "@tanstack/react-query";
import { Boxes, ClipboardList, MapPin, Route, Truck } from "lucide-react";
import { lazy, Suspense } from "react";
import { EmptyState, ErrorNotice, Loading } from "@/components/feedback";
import { Metric } from "@/components/metric";
import { RoutePlot } from "@/components/route-plot";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  locationsQuery,
  machinesQuery,
  ordersQuery,
  vehiclesQuery,
} from "@/lib/api";
import { count, kg } from "@/lib/format";

const NewOrderForm = lazy(() => import("./new-order"));

export function Dashboard() {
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
            Pregled logistike
          </h1>
          <p className="mt-2 max-w-xl text-muted-foreground">
            Provjerite naloge, kapacitete vozila i lokacije prije planiranja
            ruta.
          </p>
        </div>
        <Button asChild size="lg">
          <a href="#/planer">
            <Route aria-hidden /> Planer ruta
          </a>
        </Button>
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
        <>
          <section
            aria-label="Sažetak ulaznih podataka"
            className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4"
          >
            <Metric
              label="Transportni nalozi"
              value={count(orders.data.length)}
              icon={ClipboardList}
            />
            <Metric
              label="Vozila"
              value={count(vehicles.data.length)}
              icon={Truck}
            />
            <Metric
              label="Strojevi"
              value={count(machines.data.length)}
              icon={Boxes}
            />
            <Metric
              label="Lokacije"
              value={count(locations.data.length)}
              icon={MapPin}
            />
          </section>

          <div className="grid min-w-0 items-start gap-5 xl:grid-cols-[minmax(0,1.32fr)_minmax(0,1fr)]">
            <Card className="min-w-0 gap-3 pb-2 shadow-none">
              <CardHeader className="px-4 sm:px-6">
                <CardTitle>
                  <h2 className="text-lg">Ulazni podaci</h2>
                </CardTitle>
              </CardHeader>
              <Tabs defaultValue="orders">
                <div className="border-b px-4 pb-2 sm:px-6">
                  <TabsList aria-label="Vrsta ulaznih podataka">
                    <TabsTrigger value="orders">Nalozi</TabsTrigger>
                    <TabsTrigger value="machines">Strojevi</TabsTrigger>
                    <TabsTrigger value="locations">Lokacije</TabsTrigger>
                  </TabsList>
                </div>
                <TabsContent value="orders" className="px-2 sm:px-4">
                  <Suspense fallback={null}>
                    <NewOrderForm
                      machines={machines.data}
                      locations={locations.data}
                    />
                  </Suspense>
                  {!orders.data.length ? (
                    <EmptyState>Nema transportnih naloga.</EmptyState>
                  ) : (
                    <Table aria-label="Transportni nalozi">
                      <TableHeader>
                        <TableRow>
                          <TableHead>Nalog</TableHead>
                          <TableHead>Stroj</TableHead>
                          <TableHead className="text-right">Masa</TableHead>
                          <TableHead>Utovar</TableHead>
                          <TableHead>Istovar</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {orders.data.map((order) => (
                          <TableRow key={order.code}>
                            <TableCell className="font-semibold text-primary">
                              {order.code}
                            </TableCell>
                            <TableCell>{order.machineCode}</TableCell>
                            <TableCell className="text-right tabular-nums">
                              {kg(order.machine.weightKg)}
                            </TableCell>
                            <TableCell>{order.pickupLocationCode}</TableCell>
                            <TableCell>{order.deliveryLocationCode}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </TabsContent>
                <TabsContent value="machines" className="px-2 sm:px-4">
                  {!machines.data.length ? (
                    <EmptyState>Nema strojeva.</EmptyState>
                  ) : (
                    <Table aria-label="Strojevi">
                      <TableHeader>
                        <TableRow>
                          <TableHead>Stroj</TableHead>
                          <TableHead className="text-right">Masa</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {machines.data.map((machine) => (
                          <TableRow key={machine.code}>
                            <TableCell className="font-semibold">
                              {machine.code}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {kg(machine.weightKg)}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </TabsContent>
                <TabsContent value="locations" className="px-2 sm:px-4">
                  {!locations.data.length ? (
                    <EmptyState>Nema lokacija.</EmptyState>
                  ) : (
                    <Table aria-label="Lokacije">
                      <TableHeader>
                        <TableRow>
                          <TableHead>Oznaka</TableHead>
                          <TableHead>Naziv</TableHead>
                          <TableHead className="text-right">X (km)</TableHead>
                          <TableHead className="text-right">Y (km)</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {locations.data.map((location) => (
                          <TableRow key={location.code}>
                            <TableCell className="font-semibold">
                              {location.code}
                            </TableCell>
                            <TableCell>{location.name}</TableCell>
                            <TableCell className="text-right tabular-nums">
                              {count(location.xKm)}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {count(location.yKm)}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </TabsContent>
              </Tabs>
            </Card>
            <div className="grid min-w-0 gap-5">
              <Card className="gap-4 shadow-none">
                <CardHeader>
                  <CardTitle>
                    <h2 className="text-lg">Raspored lokacija</h2>
                  </CardTitle>
                  <CardDescription>
                    Kartezijeve koordinate u kilometrima
                  </CardDescription>
                </CardHeader>
                <CardContent className="px-4 sm:px-6">
                  <RoutePlot locations={locations.data} />
                </CardContent>
              </Card>
              <Card className="gap-3 shadow-none">
                <CardHeader>
                  <CardTitle>
                    <h2 className="text-lg">Kapaciteti vozila</h2>
                  </CardTitle>
                </CardHeader>
                <CardContent className="divide-y">
                  {!vehicles.data.length && (
                    <EmptyState>Nema vozila.</EmptyState>
                  )}
                  {vehicles.data.map((vehicle, index) => (
                    <div
                      className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-1 last:pb-0"
                      key={vehicle.code}
                    >
                      <span className="flex items-center gap-2.5 font-semibold">
                        <Truck
                          className={
                            index % 2
                              ? "size-5 text-truck-b"
                              : "size-5 text-truck-a"
                          }
                          aria-hidden
                        />
                        {vehicle.name}
                      </span>
                      <div className="flex gap-1.5">
                        <Badge variant="secondary">
                          {kg(vehicle.maxPayloadKg)}
                        </Badge>
                        <Badge variant="outline">
                          {vehicle.maxMachineCount} stroja
                        </Badge>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>
          </div>
        </>
      )}
    </>
  );
}
