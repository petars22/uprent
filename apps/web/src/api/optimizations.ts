import { queryOptions } from "@tanstack/react-query";
import { createOptimizationApi } from "@up-rent/api-client";
import { privateRequest } from "./http-client";

export const {
  googleAnalyticsQuery,
  historyQuery,
  runQuery,
  deleteRun,
  previewQuery,
  createPreview,
  validateGoogle,
  savePreview,
} = createOptimizationApi(privateRequest, queryOptions);
