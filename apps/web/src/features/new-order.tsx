import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, LoaderCircle, Plus } from "lucide-react";
import { Dialog } from "radix-ui";
import { useState, type FormEvent } from "react";
import type { Location, Machine } from "@up-rent/shared";
import { ErrorNotice } from "@/components/feedback";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { createOrder, ordersQuery } from "@/lib/api";
import { kg } from "@/lib/format";

const locationFields = [
  { name: "pickupLocationCode", label: "Lokacija preuzimanja" },
  { name: "deliveryLocationCode", label: "Lokacija isporuke" },
] as const;

const selectClassName =
  "h-10 w-full appearance-none rounded-md border border-input bg-card px-3 pr-9 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50";

export default function NewOrderForm({
  machines,
  locations,
}: {
  machines: Machine[];
  locations: Location[];
}) {
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const [createdCode, setCreatedCode] = useState("");
  const canCreate = machines.length > 0 && locations.length > 0;
  const mutation = useMutation({
    mutationFn: createOrder,
    async onSuccess(order) {
      await client.invalidateQueries({ queryKey: ordersQuery.queryKey });
      setCreatedCode(order.code);
      setOpen(false);
    },
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mutation.isPending) return;
    const fields = new FormData(event.currentTarget);
    mutation.mutate({
      machineCode: String(fields.get("machineCode") ?? ""),
      pickupLocationCode: String(fields.get("pickupLocationCode") ?? ""),
      deliveryLocationCode: String(fields.get("deliveryLocationCode") ?? ""),
    });
  }

  return (
    <div className="flex flex-wrap items-center justify-end gap-3 px-2 py-2">
      <p role="status" className="mr-auto text-sm text-muted-foreground">
        {createdCode && `Nalog ${createdCode} je spremljen.`}
        {!canCreate && "Za unos naloga potrebni su stroj i lokacije."}
      </p>
      <Dialog.Root
        open={open}
        onOpenChange={(next) => {
          if (mutation.isPending) return;
          if (next) mutation.reset();
          setOpen(next);
        }}
      >
        <Dialog.Trigger asChild>
          <Button size="sm" disabled={!canCreate}>
            <Plus aria-hidden /> Novi nalog
          </Button>
        </Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-950/45" />
          <Dialog.Content className="fixed inset-x-4 top-1/2 z-50 mx-auto max-h-[calc(100dvh-2rem)] max-w-md -translate-y-1/2 overflow-auto rounded-xl border bg-card p-5 text-card-foreground shadow-xl sm:p-6">
            <Dialog.Title className="text-xl font-semibold">
              Novi transportni nalog
            </Dialog.Title>
            <Dialog.Description className="mt-1 text-sm text-muted-foreground">
              Odaberite stroj te lokacije preuzimanja i isporuke.
            </Dialog.Description>
            <form className="mt-5 space-y-4" onSubmit={submit}>
              {mutation.error && <ErrorNotice error={mutation.error} />}
              <div className="space-y-2">
                <Label htmlFor="new-order-machine">Stroj</Label>
                <div className="relative">
                  <select
                    id="new-order-machine"
                    name="machineCode"
                    className={selectClassName}
                    defaultValue=""
                    required
                  >
                    <option value="" disabled>
                      Odaberite stroj
                    </option>
                    {machines.map((machine) => (
                      <option key={machine.code} value={machine.code}>
                        {machine.code} · {kg(machine.weightKg)}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    className="pointer-events-none absolute top-3 right-3 size-4 text-muted-foreground"
                    aria-hidden
                  />
                </div>
              </div>
              {locationFields.map(({ name, label }) => (
                <div className="space-y-2" key={name}>
                  <Label htmlFor={name}>{label}</Label>
                  <div className="relative">
                    <select
                      id={name}
                      name={name}
                      className={selectClassName}
                      defaultValue=""
                      required
                    >
                      <option value="" disabled>
                        Odaberite lokaciju
                      </option>
                      {locations.map((location) => (
                        <option key={location.code} value={location.code}>
                          {location.code} · {location.name}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      className="pointer-events-none absolute top-3 right-3 size-4 text-muted-foreground"
                      aria-hidden
                    />
                  </div>
                </div>
              ))}
              <div className="flex flex-wrap justify-end gap-2 pt-1">
                <Dialog.Close asChild>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={mutation.isPending}
                  >
                    Odustani
                  </Button>
                </Dialog.Close>
                <Button
                  type="submit"
                  disabled={mutation.isPending}
                  aria-busy={mutation.isPending}
                >
                  {mutation.isPending && (
                    <LoaderCircle className="animate-spin" aria-hidden />
                  )}
                  Spremi nalog
                </Button>
              </div>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
