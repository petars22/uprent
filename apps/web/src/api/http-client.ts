import type { ApiResponse } from "@up-rent/shared";

const base = (import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/$/, "");

export class ApiFailure extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export async function request<T>(
  path: string,
  signal?: AbortSignal,
  init?: RequestInit,
) {
  const response = await fetch(`${base}${path}`, {
    ...init,
    credentials: "same-origin",
    signal,
  }).catch((error: unknown) => {
    if (signal?.aborted) throw error;
    throw new ApiFailure(0, "NETWORK_ERROR", "Network error");
  });
  const body: ApiResponse<T> = await response.json().catch(() => {
    throw new ApiFailure(0, "UNEXPECTED_RESPONSE", "Unexpected response");
  });
  if ("error" in body)
    throw new ApiFailure(response.status, body.error.code, body.error.message);
  if (!response.ok) throw new ApiFailure(0, "REQUEST_FAILED", "Request failed");
  return body.data;
}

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

export function jsonPost(body: unknown, method = "POST"): RequestInit {
  return {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
}

export async function waitForSessionRefresh() {
  await refreshInFlight?.catch(() => {});
}
