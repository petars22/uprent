import i18n, { currentLanguage } from "@/locales/i18n";
import { createFormat } from "@up-rent/shared/format";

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
} = createFormat(currentLanguage, (key, values) => i18n.t(key, values ?? {}));
