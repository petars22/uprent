import { queryOptions } from "@tanstack/react-query";
import type {
  ApiResponse,
  AuthUser,
  Credentials,
  Location,
  Machine,
  NewOrder,
  OptimizationOptions,
  OrderDetails,
  RunSummary,
  SavedRun,
  Vehicle,
} from "@up-rent/shared";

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

async function request<T>(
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
    throw new Error("Veza s poslužiteljem nije uspjela. Pokušajte ponovno.");
  });
  const body: ApiResponse<T> = await response.json().catch(() => {
    throw new Error("Poslužitelj je vratio neočekivan odgovor.");
  });
  if ("error" in body)
    throw new ApiFailure(response.status, body.error.code, body.error.message);
  if (!response.ok) throw new Error("Zahtjev nije uspio.");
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

async function privateRequest<T>(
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

function jsonPost(body: unknown): RequestInit {
  return {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
}

export function authenticate(
  mode: "login" | "register",
  credentials: Credentials,
) {
  return request<AuthUser>(`/auth/${mode}`, undefined, jsonPost(credentials));
}

export async function signOut() {
  await refreshInFlight?.catch(() => {});
  return request("/auth/logout", undefined, { method: "POST" });
}

export const vehiclesQuery = queryOptions({
  queryKey: ["vehicles"],
  queryFn: ({ signal }) => privateRequest<Vehicle[]>("/vehicles", signal),
});
export const machinesQuery = queryOptions({
  queryKey: ["machines"],
  queryFn: ({ signal }) => privateRequest<Machine[]>("/machines", signal),
});
export const locationsQuery = queryOptions({
  queryKey: ["locations"],
  queryFn: ({ signal }) => privateRequest<Location[]>("/locations", signal),
});
export const ordersQuery = queryOptions({
  queryKey: ["orders"],
  queryFn: ({ signal }) => privateRequest<OrderDetails[]>("/orders", signal),
});
export function createOrder(order: NewOrder) {
  return privateRequest<OrderDetails>("/orders", undefined, jsonPost(order));
}
export const historyQuery = queryOptions({
  queryKey: ["runs"],
  queryFn: ({ signal }) =>
    privateRequest<RunSummary[]>("/optimization-runs", signal),
});
export const runQuery = (id: string) =>
  queryOptions({
    queryKey: ["run", id],
    queryFn: ({ signal }) =>
      privateRequest<SavedRun>(
        `/optimization-runs/${encodeURIComponent(id)}`,
        signal,
      ),
    staleTime: Infinity,
  });
export function createRun(settings: OptimizationOptions) {
  return privateRequest<SavedRun>(
    "/optimization-runs",
    undefined,
    jsonPost(settings),
  );
}
