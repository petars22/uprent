import type { QueryClient } from "@tanstack/react-query";
import type { AuthUser } from "@up-rent/shared";
import { sessionQuery } from "./auth";

export function setSession(client: QueryClient, user: AuthUser | null) {
  void client.cancelQueries({ queryKey: sessionQuery.queryKey, exact: true });
  client.setQueryData(sessionQuery.queryKey, user);
  const privateQueries = {
    predicate: (query: { queryKey: readonly unknown[] }) =>
      query.queryKey[0] !== "session",
  };
  void client.cancelQueries(privateQueries);
  client.removeQueries(privateQueries);
}
