import { queryOptions } from "@tanstack/react-query";
import type { AuthUser, Credentials } from "@up-rent/shared";
import {
  ApiFailure,
  jsonPost,
  privateRequest,
  request,
  waitForSessionRefresh,
} from "./http-client";

export const sessionQuery = queryOptions({
  queryKey: ["session"],
  retry: false,
  queryFn: async ({ signal }) => {
    try {
      return await privateRequest<AuthUser>("/auth/me", signal);
    } catch (error) {
      if (error instanceof ApiFailure && error.code === "SESSION_REQUIRED")
        return null;
      throw error;
    }
  },
});

export function authenticate(
  mode: "login" | "register",
  credentials: Credentials,
) {
  return request<AuthUser>(`/auth/${mode}`, undefined, jsonPost(credentials));
}

export async function signOut() {
  await waitForSessionRefresh();
  return request("/auth/logout", undefined, { method: "POST" });
}
