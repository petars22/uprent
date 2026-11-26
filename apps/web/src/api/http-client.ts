import { ApiFailure, createRequest } from "@up-rent/api-client";
export { ApiFailure, jsonPost } from "@up-rent/api-client";

export const request = createRequest(
  import.meta.env.VITE_API_BASE_URL || "/api",
  { credentials: "same-origin" },
);

let refreshInFlight: Promise<unknown> | undefined;

function refreshSession() {
  refreshInFlight ??= request("/auth/refresh", undefined, {
    method: "POST",
  }).finally(() => {
    refreshInFlight = undefined;
  });
  return refreshInFlight;
}

export async function privateRequest<T>(
  path: string,
  signal?: AbortSignal,
  init?: RequestInit,
) {
  try {
    return await request<T>(path, signal, init);
  } catch (error) {
    if (!(error instanceof ApiFailure) || error.code !== "SESSION_REQUIRED")
      throw error;
  }
  signal?.throwIfAborted();
  try {
    await refreshSession();
  } catch (error) {
    if (!(error instanceof ApiFailure) || error.code !== "SESSION_REQUIRED")
      throw error;
    // Another tab may already have rotated the shared cookie.
  }
  return request<T>(path, signal, init);
}

export async function waitForSessionRefresh() {
  await refreshInFlight?.catch(() => {});
}
