import { authenticate } from "@/api/auth";
import { setSession } from "@/api/session-cache";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { Credentials } from "@up-rent/shared";

export function useAuthentication(mode: "login" | "register") {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (credentials: Credentials) => authenticate(mode, credentials),
    onSuccess(user) {
      setSession(client, user);
    },
  });
}
