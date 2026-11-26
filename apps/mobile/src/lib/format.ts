import { createFormat } from "@up-rent/shared/format";
import i18n from "./i18n";

export const {
  count,
  kg,
  km,
  duration,
  percent,
  date,
  scheduleTimeZone,
  scheduleStart,
  scheduleTime,
  locationName,
  vehicleName,
  trafficReport,
} = createFormat(
  () => (i18n.resolvedLanguage === "en" ? "en" : "hr"),
  (key, values) => i18n.t(key, values ?? {}),
);
