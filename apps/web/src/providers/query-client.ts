import { ApiFailure } from "@/api/http-client";
import { setSession } from "@/api/session-cache";
import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";

export const queryClient = new QueryClient({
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
