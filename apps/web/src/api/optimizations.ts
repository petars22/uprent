import { queryOptions } from "@tanstack/react-query";
import type {
  OptimizationRequest,
  RunSummary,
  SavedRun,
} from "@up-rent/shared";
import { jsonPost, privateRequest } from "./http-client";

export const historyQuery = queryOptions({
  queryKey: ["runs"],
  queryFn: ({ signal }) =>
    privateRequest<RunSummary[]>("/optimization-runs", signal),
});
const runPath = (id: string) => `/optimization-runs/${encodeURIComponent(id)}`;

export const runQuery = (id: string) =>
  queryOptions({
    queryKey: ["run", id],
    queryFn: ({ signal }) => privateRequest<SavedRun>(runPath(id), signal),
    staleTime: Infinity,
  });
export function deleteRun(id: string) {
  return privateRequest<null>(runPath(id), undefined, { method: "DELETE" });
}

const previewPath = (id: string) =>
  `/optimization-previews/${encodeURIComponent(id)}`;

export const previewQuery = (id: string) =>
  queryOptions({
    queryKey: ["run-preview", id],
    queryFn: ({ signal }) => privateRequest<SavedRun>(previewPath(id), signal),
  });

export function createPreview(settings: OptimizationRequest) {
  return privateRequest<SavedRun>(
    "/optimization-previews",
    undefined,
    jsonPost(settings),
  );
}

export function savePreview({ id, name }: { id: string; name: string }) {
  return privateRequest<SavedRun>(
    `${previewPath(id)}/save`,
    undefined,
    jsonPost({ name }),
  );
}
