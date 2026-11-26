import {
  ApiFailure,
  createCatalogApi,
  createOptimizationApi,
  createRequest,
  jsonPost,
  type RequestClient,
} from "@up-rent/api-client";
import type { AuthUser, Credentials } from "@up-rent/shared";
import { isPrivateIPv4 } from "@up-rent/shared/private-ipv4";
import { queryOptions } from "@tanstack/react-query";
import * as SecureStore from "expo-secure-store";

interface Tokens {
  access: string;
  refresh: string;
}

const refreshKey = "uprent-refresh-token";
const base = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/$/, "");
function isSupportedApiUrl(value?: string) {
  if (!value) return false;
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" ||
      (__DEV__ && url.protocol === "http:" && isPrivateIPv4(url.hostname))
    );
  } catch {
    return false;
  }
}
const validTransport = isSupportedApiUrl(base);
const transport = createRequest(base ? base + "/mobile" : "", {
  credentials: "omit",
});
let access: string | undefined;
let refreshing: Promise<boolean> | undefined;

const request: RequestClient = async (path, signal, init) => {
  if (!validTransport) {
    throw new ApiFailure(0, "MOBILE_API_URL_REQUIRED", "EXPO_PUBLIC_API_URL");
  }
  return transport(path, signal, init);
};

function withAccess(init?: RequestInit): RequestInit {
  const headers = new Headers(init?.headers);
  if (access) headers.set("Authorization", "Bearer " + access);
  return { ...init, headers };
}

async function saveTokens(tokens: Tokens) {
  await SecureStore.setItemAsync(refreshKey, tokens.refresh);
  access = tokens.access;
}

async function clearTokens() {
  access = undefined;
  await SecureStore.deleteItemAsync(refreshKey);
}

function refreshSession() {
  refreshing ??= (async () => {
    const refresh = await SecureStore.getItemAsync(refreshKey);
    if (!refresh) return false;
    try {
      const tokens = await request<Tokens>(
        "/auth/refresh",
        undefined,
        jsonPost({ refresh }),
      );
      await saveTokens(tokens);
      return true;
    } catch (error) {
      if (!(error instanceof ApiFailure) || error.code !== "SESSION_REQUIRED")
        throw error;
      await clearTokens();
      return false;
    }
  })().finally(() => {
    refreshing = undefined;
  });
  return refreshing;
}

const privateRequest: RequestClient = async <T>(
  path: string,
  signal?: AbortSignal,
  init?: RequestInit,
) => {
  const previousAccess = access;
  try {
    return await request<T>(path, signal, withAccess(init));
  } catch (error) {
    if (!(error instanceof ApiFailure) || error.code !== "SESSION_REQUIRED")
      throw error;
    if (signal?.aborted) throw signal.reason ?? error;
    if (previousAccess === access && !(await refreshSession())) throw error;
    return request<T>(path, signal, withAccess(init));
  }
};

export const catalog = createCatalogApi(privateRequest, queryOptions);
export function localVehiclePhotoSource(code: string, version?: string) {
  if (!__DEV__ || !validTransport || !base || !access || !version)
    return undefined;
  if (!isPrivateIPv4(new URL(base).hostname)) return undefined;
  return {
    uri: `${base}/mobile/vehicles/${encodeURIComponent(code)}/photo?v=${encodeURIComponent(version)}`,
    headers: { Authorization: "Bearer " + access },
  };
}
export const optimizations = createOptimizationApi(
  privateRequest,
  queryOptions,
);

export const sessionQuery = queryOptions({
  queryKey: ["session"],
  retry: false,
  queryFn: async ({ signal }) => {
    if (!access && !(await refreshSession())) return null;
    try {
      return await privateRequest<AuthUser>("/auth/me", signal);
    } catch (error) {
      if (error instanceof ApiFailure && error.code === "SESSION_REQUIRED")
        return null;
      throw error;
    }
  },
});

export async function authenticate(
  mode: "login" | "register",
  credentials: Credentials,
) {
  const { user, ...tokens } = await request<Tokens & { user: AuthUser }>(
    "/auth/" + mode,
    undefined,
    jsonPost(credentials),
  );
  await saveTokens(tokens);
  return user;
}

export async function signOut() {
  await refreshing?.catch(() => undefined);
  try {
    const refresh = await SecureStore.getItemAsync(refreshKey);
    await request("/auth/logout", undefined, withAccess(jsonPost({ refresh })));
  } finally {
    await clearTokens();
  }
}
