import {
  MutationCache,
  QueryCache,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app/app";
import { ApiFailure } from "./lib/api";
import { setSession } from "./lib/session";
import "./index.css";

const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError: endExpiredSession }),
  mutationCache: new MutationCache({ onError: endExpiredSession }),
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: (attempt, error) => !sessionExpired(error) && attempt < 1,
    },
  },
});

function sessionExpired(error: unknown) {
  return error instanceof ApiFailure && error.code === "SESSION_REQUIRED";
}

function endExpiredSession(error: unknown) {
  if (sessionExpired(error)) setSession(queryClient, null);
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </StrictMode>,
);
