import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";
import {
  ClipboardList,
  History,
  LayoutDashboard,
  LogOut,
  Route,
  Truck,
} from "lucide-react";
import { ErrorNotice, Loading } from "@/components/feedback";
import { Button } from "@/components/ui/button";
import { AuthScreen } from "@/features/auth";
import { Dashboard } from "@/features/dashboard";
import { HistoryView } from "@/features/history";
import { Planner } from "@/features/planner";
import { Results } from "@/features/results";
import { sessionQuery, signOut } from "@/lib/api";
import { setSession } from "@/lib/session";
import { cn } from "@/lib/utils";

const navigation = [
  { key: "podaci", title: "Pregled", href: "#/podaci", icon: LayoutDashboard },
  { key: "planer", title: "Planer ruta", href: "#/planer", icon: Route },
  { key: "povijest", title: "Povijest", href: "#/povijest", icon: History },
];

function subscribe(callback: () => void) {
  window.addEventListener("hashchange", callback);
  return () => window.removeEventListener("hashchange", callback);
}
function currentHash() {
  return window.location.hash;
}

export function App() {
  const hash = useSyncExternalStore(subscribe, currentHash);
  const client = useQueryClient();
  const session = useQuery(sessionQuery);
  const logout = useMutation({
    mutationFn: signOut,
    onSuccess() {
      setSession(client, null);
      window.location.hash = "/prijava";
    },
  });
  const [, section, runId] = hash.split("/");
  if (session.isPending || session.isError) {
    return (
      <main className="mx-auto max-w-lg px-4 py-12">
        {session.error ? (
          <ErrorNotice
            error={session.error}
            retry={() => void session.refetch()}
          />
        ) : (
          <Loading label="Provjera prijave…" />
        )}
      </main>
    );
  }
  if (!session.data) {
    const mode = section === "registracija" ? "register" : "login";
    const returnTo = navigation.some(({ key }) => key === section)
      ? hash
      : "#/podaci";
    return <AuthScreen key={mode} mode={mode} returnTo={returnTo} />;
  }
  const selected =
    navigation.find(({ key }) => key === section) ?? navigation[0];
  const title =
    selected.key === "planer" && runId
      ? "Rezultati optimizacije"
      : selected.title;

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[218px_minmax(0,1fr)] xl:grid-cols-[242px_minmax(0,1fr)]">
      <a
        className="sr-only rounded-md bg-white p-3 focus:not-sr-only focus:absolute focus:z-20"
        href="#sadrzaj"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById("sadrzaj")?.focus();
        }}
      >
        Preskoči na sadržaj
      </a>
      <aside className="bg-sidebar-panel text-white md:sticky md:top-0 md:flex md:h-dvh md:flex-col">
        <a
          href="#/podaci"
          className="flex items-center gap-3 px-4 py-4 md:px-6 md:py-7"
        >
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-[#3265df] text-white">
            <Truck aria-hidden className="size-5" />
          </span>
          <span>
            <span className="block text-lg leading-tight font-bold tracking-[.05em]">
              UP RENT
            </span>
            <span className="block text-xs leading-tight text-slate-300">
              Planer logistike
            </span>
          </span>
        </a>
        <nav
          className="flex gap-1 px-3 pb-3 md:flex-col md:px-4 md:pt-4"
          aria-label="Glavna navigacija"
        >
          {navigation.map(({ key, title, href, icon: Icon }) => (
            <a
              key={key}
              href={href}
              aria-current={selected.key === key ? "page" : undefined}
              className={cn(
                "flex min-h-11 flex-1 items-center justify-center gap-2.5 rounded-lg px-3 text-sm font-medium outline-offset-2 hover:bg-white/10 md:flex-none md:justify-start",
                selected.key === key
                  ? "bg-sidebar-active text-white"
                  : "text-slate-300",
              )}
            >
              <Icon
                className={cn(
                  "size-4 shrink-0",
                  selected.key === key && "text-blue-300",
                )}
                aria-hidden
              />
              {title}
            </a>
          ))}
        </nav>
        <div className="mt-auto hidden px-5 pb-6 md:block">
          <div className="flex items-center gap-2 border-t border-white/15 pt-4 text-sm text-slate-300">
            <ClipboardList className="size-4" aria-hidden /> Transport strojeva
          </div>
        </div>
      </aside>
      <div className="min-w-0">
        <header className="border-b bg-white px-4 sm:px-7 lg:px-9">
          <div className="mx-auto flex min-h-14 max-w-[1430px] flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2 text-sm text-muted-foreground">
            <div>
              Logistika{" "}
              <span aria-hidden className="px-2.5 text-slate-400">
                /
              </span>
              <span className="font-semibold text-foreground">{title}</span>
            </div>
            <div className="flex min-w-0 items-center gap-2">
              <span className="max-w-36 truncate" title={session.data.username}>
                {session.data.username}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={logout.isPending}
                onClick={() => logout.mutate()}
              >
                <LogOut aria-hidden /> Odjava
              </Button>
            </div>
          </div>
        </header>
        <main
          id="sadrzaj"
          tabIndex={-1}
          className="mx-auto max-w-[1500px] space-y-6 px-4 py-6 outline-none sm:px-7 sm:py-8 lg:px-9"
        >
          {logout.error && (
            <ErrorNotice error={logout.error} retry={() => logout.mutate()} />
          )}
          {selected.key === "podaci" && <Dashboard />}
          {selected.key === "planer" &&
            (runId ? <Results key={runId} id={runId} /> : <Planner />)}
          {selected.key === "povijest" && <HistoryView />}
        </main>
      </div>
    </div>
  );
}
