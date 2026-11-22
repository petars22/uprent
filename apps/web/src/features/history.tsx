import { useQuery } from "@tanstack/react-query";
import { History } from "lucide-react";
import { EmptyState, ErrorNotice, Loading } from "@/components/feedback";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { historyQuery } from "@/lib/api";
import { date, km } from "@/lib/format";

export function HistoryView() {
  const history = useQuery(historyQuery);
  return (
    <>
      <section>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          Povijest optimizacija
        </h1>
        <p className="mt-2 text-muted-foreground">
          Otvorite prethodno spremljeni plan i njegove ulazne podatke.
        </p>
      </section>
      {history.isPending && <Loading />}
      {history.error && (
        <ErrorNotice
          error={history.error}
          retry={() => void history.refetch()}
        />
      )}
      {history.data && (
        <Card className="overflow-hidden py-0 shadow-none">
          {history.data.length === 0 ? (
            <EmptyState>
              <History
                aria-hidden
                className="mx-auto mb-3 size-7 text-primary"
              />
              Još nema spremljenih optimizacija.
              <Button className="mx-auto mt-4 flex w-fit" asChild>
                <a href="#/planer">Otvori planer</a>
              </Button>
            </EmptyState>
          ) : (
            <Table aria-label="Spremljene optimizacije">
              <TableHeader>
                <TableRow className="bg-muted/40">
                  <TableHead className="pl-5">Vrijeme izračuna</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Izvršeni nalozi</TableHead>
                  <TableHead className="text-right">Udaljenost</TableHead>
                  <TableHead>
                    <span className="sr-only">Detalji</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {history.data.map((run) => (
                  <TableRow key={run.id}>
                    <TableCell className="pl-5 font-medium">
                      <time dateTime={run.createdAt}>
                        {date(run.createdAt)}
                      </time>
                    </TableCell>
                    <TableCell>
                      <Badge
                        className={
                          run.status === "COMPLETE"
                            ? "bg-emerald-50 text-emerald-800"
                            : "bg-amber-100 text-amber-900"
                        }
                      >
                        {run.status === "COMPLETE"
                          ? "Potpuni plan"
                          : "Djelomični plan"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {run.completedOrderCount} / {run.inputOrderCount}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {km(run.totalDistanceKm)}
                    </TableCell>
                    <TableCell className="pr-4 text-right">
                      <Button variant="ghost" size="sm" asChild>
                        <a
                          href={`#/planer/${run.id}`}
                          aria-label={`Otvori plan od ${date(run.createdAt)}`}
                        >
                          Otvori
                        </a>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Card>
      )}
    </>
  );
}
