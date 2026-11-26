import { sessionQuery } from "@/api/auth";
import { LoginScreen } from "@/components/auth/login-screen";
import { RegisterScreen } from "@/components/auth/register-screen";
import { ErrorNotice, Loading } from "@/components/feedback";
import { AppLayout } from "@/components/layout/app-layout";
import { useQuery } from "@tanstack/react-query";
import { lazy, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Navigate, Route, Routes, useLocation, type Path } from "react-router";
import { paths, plannerSegments } from "./paths";

const DashboardRoute = lazy(() =>
  import("./dashboard-route").then(({ DashboardRoute }) => ({
    default: DashboardRoute,
  })),
);

const PlannerRoute = lazy(() =>
  import("./planner-route").then(({ PlannerRoute }) => ({
    default: PlannerRoute,
  })),
);
const HistoryRoute = lazy(() =>
  import("./history-route").then(({ HistoryRoute }) => ({
    default: HistoryRoute,
  })),
);
const AnalyticsRoute = lazy(() => import("./analytics-route"));
const ResultsRoute = lazy(() =>
  import("./results-route").then(({ ResultsRoute }) => ({
    default: ResultsRoute,
  })),
);
function RequireSignIn() {
  const { pathname, search, hash } = useLocation();
  return (
    <Navigate
      to={paths.signIn}
      replace
      state={{ returnTo: { pathname, search, hash } }}
    />
  );
}

function EntryRoute() {
  const legacyPath = useLocation().hash.slice(1);
  const isLegacyPath =
    /^\/(?:podaci|planer|povijest|prijava|registracija)(?:[/?#]|$)/.test(
      legacyPath,
    );
  return <Navigate to={isLegacyPath ? legacyPath : paths.overview} replace />;
}

function GuestRoute({
  children,
  signedIn,
}: {
  children: ReactNode;
  signedIn: boolean;
}) {
  const { state } = useLocation();
  const returnTo =
    (state as { returnTo?: Path } | null)?.returnTo ?? paths.overview;
  return signedIn ? <Navigate to={returnTo} replace /> : children;
}

export function AppRoutes() {
  const { t } = useTranslation();
  const session = useQuery(sessionQuery);
  if (session.isPending || session.isError) {
    return (
      <main className="mx-auto max-w-lg px-4 py-12">
        {session.error ? (
          <ErrorNotice
            error={session.error}
            retry={() => void session.refetch()}
          />
        ) : (
          <Loading label={t("checkingSession")} />
        )}
      </main>
    );
  }
  return (
    <Routes>
      <Route index element={<EntryRoute />} />
      <Route
        path={paths.signIn}
        element={
          <GuestRoute signedIn={Boolean(session.data)}>
            <LoginScreen />
          </GuestRoute>
        }
      />
      <Route
        path={paths.register}
        element={
          <GuestRoute signedIn={Boolean(session.data)}>
            <RegisterScreen />
          </GuestRoute>
        }
      />
      <Route
        element={
          session.data ? <AppLayout user={session.data} /> : <RequireSignIn />
        }
      >
        <Route path={paths.overview} element={<DashboardRoute />} />
        <Route path={paths.planner}>
          <Route index element={<PlannerRoute />} />
          <Route
            path={plannerSegments.previewPattern}
            element={<ResultsRoute preview />}
          />
          <Route path={plannerSegments.runPattern} element={<ResultsRoute />} />
        </Route>
        <Route path={paths.history} element={<HistoryRoute />} />
        <Route path={paths.analytics} element={<AnalyticsRoute />} />
      </Route>
      <Route path="*" element={<Navigate to={paths.overview} replace />} />
    </Routes>
  );
}
