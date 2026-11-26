import type { queryOptions as defineQueryOptions } from "@tanstack/react-query";
import type {
  GoogleAnalytics,
  OptimizationPreview,
  OptimizationRequest,
  RunSummary,
  SavedRun,
} from "@up-rent/shared";
import { jsonPost, type RequestClient } from "./http";

export function createOptimizationApi(
  privateRequest: RequestClient,
  queryOptions: typeof defineQueryOptions,
) {
  const historyQuery = queryOptions({
    queryKey: ["runs"],
    queryFn: ({ signal }) =>
      privateRequest<RunSummary[]>("/optimization-runs", signal),
  });
  const runPath = (id: string) =>
    `/optimization-runs/${encodeURIComponent(id)}`;

  const runQuery = (id: string) =>
    queryOptions({
      queryKey: ["run", id],
      queryFn: ({ signal }) => privateRequest<SavedRun>(runPath(id), signal),
      staleTime: Infinity,
    });
  function deleteRun(id: string) {
    return privateRequest<null>(runPath(id), undefined, { method: "DELETE" });
  }

  const previewPath = (id: string) =>
    `/optimization-previews/${encodeURIComponent(id)}`;

  const previewQuery = (id: string) =>
    queryOptions({
      queryKey: ["run-preview", id],
      queryFn: ({ signal }) =>
        privateRequest<OptimizationPreview>(previewPath(id), signal),
    });

  function createPreview(settings: OptimizationRequest) {
    return privateRequest<OptimizationPreview>(
      "/optimization-previews",
      undefined,
      jsonPost(settings),
    );
  }

  function savePreview({ id, name }: { id: string; name: string }) {
    return privateRequest<SavedRun>(
      `${previewPath(id)}/save`,
      undefined,
      jsonPost({ name }),
    );
  }
  return {
    googleAnalyticsQuery: (month?: string) =>
      queryOptions({
        queryKey: ["google-analytics", month],
        queryFn: ({ signal }) =>
          privateRequest<GoogleAnalytics>(
            "/google-analytics" +
              (month ? "?month=" + encodeURIComponent(month) : ""),
            signal,
          ),
        staleTime: 0,
      }),
    validateGoogle: (selection: OptimizationRequest) =>
      privateRequest<{ valid: boolean }>(
        "/optimization-validations/google",
        undefined,
        jsonPost(selection),
      ),
    historyQuery,
    runQuery,
    deleteRun,
    previewQuery,
    createPreview,
    savePreview,
  };
}
