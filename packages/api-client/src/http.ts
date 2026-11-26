import type { ApiResponse } from "@up-rent/shared";

export class ApiFailure extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export type RequestClient = <T>(
  path: string,
  signal?: AbortSignal,
  init?: RequestInit,
) => Promise<T>;

export function createRequest(
  baseUrl: string,
  defaults?: RequestInit,
): RequestClient {
  const base = baseUrl.replace(/\/$/, "");
  return async function request<T>(
    path: string,
    signal?: AbortSignal,
    init?: RequestInit,
  ) {
    const response = await fetch(`${base}${path}`, {
      ...defaults,
      ...init,
      signal,
    }).catch((error: unknown) => {
      if (signal?.aborted) throw error;
      throw new ApiFailure(0, "NETWORK_ERROR", "Network error");
    });
    const body: ApiResponse<T> = await response.json().catch(() => {
      throw new ApiFailure(0, "UNEXPECTED_RESPONSE", "Unexpected response");
    });
    if ("error" in body)
      throw new ApiFailure(
        response.status,
        body.error.code,
        body.error.message,
      );
    if (!response.ok)
      throw new ApiFailure(0, "REQUEST_FAILED", "Request failed");
    return body.data;
  };
}

export function jsonPost(body: unknown, method = "POST"): RequestInit {
  return {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
}
