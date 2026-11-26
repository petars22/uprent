import { ApiFailure } from "@up-rent/api-client";
import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";
import { sessionQuery } from "./api";

function isExpired(error: unknown) {
  return error instanceof ApiFailure && error.code === "SESSION_REQUIRED";
}

export function clearPrivateCache() {
  const privateQueries = {
    predicate: (query: { queryKey: readonly unknown[] }) =>
      query.queryKey[0] !== "session",
  };
  void queryClient.cancelQueries(privateQueries);
  queryClient.removeQueries(privateQueries);
}

function onError(error: unknown) {
  if (isExpired(error)) {
    queryClient.setQueryData(sessionQuery.queryKey, null);
    clearPrivateCache();
  }
}

export const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError }),
  mutationCache: new MutationCache({ onError }),
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: (count, error) => !isExpired(error) && count < 1,
    },
  },
});
