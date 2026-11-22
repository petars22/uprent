import { CircleAlert, LoaderCircle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export function Loading({
  label = "Učitavanje podataka…",
}: {
  label?: string;
}) {
  return (
    <div
      role="status"
      className="flex items-center gap-3 rounded-xl border bg-card p-6 text-sm text-muted-foreground"
    >
      <LoaderCircle aria-hidden className="size-5 animate-spin text-primary" />
      {label}
    </div>
  );
}

export function ErrorNotice({
  error,
  retry,
}: {
  error: Error;
  retry?: () => void;
}) {
  return (
    <Alert variant="destructive">
      <CircleAlert aria-hidden />
      <AlertTitle>Došlo je do pogreške</AlertTitle>
      <AlertDescription>
        {error.message}
        {retry && (
          <Button
            className="mt-3 w-fit"
            size="sm"
            variant="outline"
            onClick={retry}
          >
            Pokušaj ponovno
          </Button>
        )}
      </AlertDescription>
    </Alert>
  );
}

export function EmptyState({ children }: { children: React.ReactNode }) {
  return (
    <p className="px-5 py-10 text-center text-sm text-muted-foreground">
      {children}
    </p>
  );
}
