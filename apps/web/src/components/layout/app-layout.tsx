import { signOut } from "@/api/auth";
import { setSession } from "@/api/session-cache";
import { ErrorNotice, Loading } from "@/components/feedback";
import { navigation } from "@/routes/navigation";
import { paths } from "@/routes/paths";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { AuthUser } from "@up-rent/shared";
import { Suspense } from "react";
import { useTranslation } from "react-i18next";
import { Outlet, useMatch, useNavigate } from "react-router";
import { AppHeader } from "./app-header";
import { AppSidebar } from "./app-sidebar";

export function AppLayout({ user }: { user: AuthUser }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const plannerMatch = useMatch(`${paths.planner}/*`);
  const historyMatch = useMatch(paths.history);
  const analyticsMatch = useMatch(paths.analytics);
  const wide = Boolean(useMatch(paths.overview));
  const selected = plannerMatch
    ? navigation[1]
    : historyMatch
      ? navigation[2]
      : analyticsMatch
        ? navigation[3]
        : navigation[0];
  const title = plannerMatch?.params["*"] ? t("results") : t(selected.titleKey);
  const client = useQueryClient();
  const logout = useMutation({
    mutationFn: signOut,
    onSuccess() {
      setSession(client, null);
      void navigate(paths.signIn, { replace: true });
    },
  });
  return (
    <div className="min-h-dvh md:flex">
      <a
        className="sr-only rounded-md bg-card p-3 focus:not-sr-only focus:absolute focus:z-20"
        href="#sadrzaj"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById("sadrzaj")?.focus();
        }}
      >
        {t("skipContent")}
      </a>
      <AppSidebar selectedKey={selected.key} />
      <div className="min-w-0 flex-1">
        <AppHeader
          title={title}
          wide={wide}
          username={user.username}
          signingOut={logout.isPending}
          onSignOut={() => logout.mutate()}
        />
        <main
          id="sadrzaj"
          tabIndex={-1}
          className={`mx-auto space-y-6 px-4 py-6 outline-none sm:px-7 sm:py-8 lg:px-9 ${wide ? "max-w-[1800px]" : "max-w-[1500px]"}`}
        >
          {logout.error && (
            <ErrorNotice error={logout.error} retry={() => logout.mutate()} />
          )}
          <Suspense fallback={<Loading />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
}
