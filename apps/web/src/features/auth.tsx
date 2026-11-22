import { useMutation, useQueryClient } from "@tanstack/react-query";
import { LoaderCircle, Truck } from "lucide-react";
import type { Credentials } from "@up-rent/shared";
import type { FormEvent } from "react";
import { ErrorNotice } from "@/components/feedback";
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
import { authenticate } from "@/lib/api";
import { setSession } from "@/lib/session";

export function AuthScreen({
  mode,
  returnTo,
}: {
  mode: "login" | "register";
  returnTo: string;
}) {
  const client = useQueryClient();
  const registering = mode === "register";
  const submission = useMutation({
    mutationFn: (credentials: Credentials) => authenticate(mode, credentials),
    onSuccess(user) {
      setSession(client, user);
      window.location.hash = returnTo;
    },
  });
  const title = registering ? "Izradi račun" : "Prijava";

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    submission.mutate({
      username: String(fields.get("username") ?? ""),
      password: String(fields.get("password") ?? ""),
    });
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-background p-4 sm:p-8">
      <div className="w-full max-w-md space-y-5">
        <div className="flex items-center gap-3 px-1">
          <span className="grid size-10 place-items-center rounded-lg bg-primary text-primary-foreground">
            <Truck className="size-5" aria-hidden />
          </span>
          <div>
            <p className="font-bold tracking-wide">UP RENT</p>
            <p className="text-sm text-muted-foreground">Planer logistike</p>
          </div>
        </div>
        <Card className="gap-5 shadow-xs">
          <CardHeader>
            <CardTitle>
              <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
            </CardTitle>
            <CardDescription>
              {registering
                ? "Izradi račun za pristup planeru."
                : "Prijavi se za pristup planeru ruta."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={submit}>
              {submission.error && <ErrorNotice error={submission.error} />}
              <div className="space-y-2">
                <Label htmlFor="username">Korisničko ime</Label>
                <Input
                  id="username"
                  name="username"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                  minLength={3}
                  maxLength={32}
                  pattern="[A-Za-z0-9][A-Za-z0-9_.\\-]{2,31}"
                  aria-describedby={registering ? "username-hint" : undefined}
                />
                {registering && (
                  <p
                    id="username-hint"
                    className="text-sm text-muted-foreground"
                  >
                    Od 3 do 32 znaka. Koristi slova od A do Z, brojeve, točku,
                    podvlaku ili crticu.
                  </p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Lozinka</Label>
                <Input
                  id="password"
                  name="password"
                  type="password"
                  required
                  minLength={registering ? 12 : 1}
                  maxLength={128}
                  autoComplete={
                    registering ? "new-password" : "current-password"
                  }
                  aria-describedby={registering ? "password-hint" : undefined}
                />
                {registering && (
                  <p
                    id="password-hint"
                    className="text-sm text-muted-foreground"
                  >
                    Najmanje 12 znakova.
                  </p>
                )}
              </div>
              <Button
                className="w-full"
                size="lg"
                disabled={submission.isPending}
                aria-busy={submission.isPending}
                type="submit"
              >
                {submission.isPending && (
                  <LoaderCircle className="animate-spin" aria-hidden />
                )}
                {registering ? "Registriraj se" : "Prijavi se"}
              </Button>
            </form>
            <p className="mt-5 text-center text-sm text-muted-foreground">
              {registering ? "Već imaš račun?" : "Nemaš račun?"}{" "}
              <a
                className="rounded-sm font-semibold text-primary underline-offset-4 hover:underline"
                href={registering ? "#/prijava" : "#/registracija"}
              >
                {registering ? "Prijavi se" : "Registriraj se"}
              </a>
            </p>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
