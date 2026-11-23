import i18n, { currentLanguage } from "@/locales/i18n";
import { ApiFailure } from "./http-client";

export function errorMessage(error: Error): string {
  if (!(error instanceof ApiFailure)) return i18n.t("requestFailed");
  const key = `api.${error.code}`;
  if (error.status !== 0 && currentLanguage() === "hr") return error.message;
  if (
    error.code === "INVALID_PLANNING_INPUT" &&
    error.message === i18n.getFixedT("hr")("addVehicleHint")
  )
    return i18n.t("addVehicleHint");
  return i18n.t(key, { defaultValue: i18n.t("requestFailed") });
}
