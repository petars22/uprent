import { ApiFailure } from "@up-rent/api-client";
import type { TFunction } from "i18next";

export function errorMessage(error: unknown, t: TFunction) {
  if (!(error instanceof ApiFailure)) return t("requestFailed");
  if (error.code === "MOBILE_API_URL_REQUIRED") return t("mobile.apiAddress");
  return t("api." + error.code, {
    defaultValue: error.status ? error.message : t("requestFailed"),
  });
}
