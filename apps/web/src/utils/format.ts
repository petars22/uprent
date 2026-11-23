import i18n, { currentLanguage } from "@/locales/i18n";
import type { Location, Vehicle } from "@up-rent/shared";

function formatters(locale: string) {
  return {
    integer: new Intl.NumberFormat(locale),
    decimal: new Intl.NumberFormat(locale, {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    }),
    percent: new Intl.NumberFormat(locale, {
      style: "percent",
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    }),
    dateTime: new Intl.DateTimeFormat(locale, {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Europe/Zagreb",
    }),
    scheduleDate: new Intl.DateTimeFormat(locale, {
      dateStyle: "medium",
      timeStyle: "medium",
    }),
    scheduleTime: new Intl.DateTimeFormat(locale, {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    }),
    scheduleDay: new Intl.DateTimeFormat(locale, { dateStyle: "medium" }),
  };
}

const formats = { hr: formatters("hr-HR"), en: formatters("en-GB") };

const current = () => formats[currentLanguage()];

export const count = (value: number) => current().integer.format(value);
export const kg = (value: number) => `${count(value)} kg`;
export const km = (value: number) => `${current().decimal.format(value)} km`;
export function duration(value: number): string {
  const totalMinutes = Math.round(value);
  const hours = Math.floor(totalMinutes / 60);
  return `${count(hours)} h ${count(totalMinutes % 60)} min`;
}
export const percent = (value: number) => current().percent.format(value / 100);
export const date = (iso: string) => current().dateTime.format(new Date(iso));

export const scheduleTimeZone =
  formats.hr.scheduleTime.resolvedOptions().timeZone;
export const scheduleStart = (iso: string) =>
  current().scheduleDate.format(new Date(iso));

export function scheduleTime(
  iso: string | null,
  elapsedMinutes: number,
): string {
  if (!iso) return duration(elapsedMinutes);
  const start = new Date(iso);
  const time = new Date(start.getTime() + elapsedMinutes * 60_000);
  const { scheduleDay, scheduleDate, scheduleTime } = current();
  return (
    scheduleDay.format(time) === scheduleDay.format(start)
      ? scheduleTime
      : scheduleDate
  ).format(time);
}

export function locationName(location: Location): string {
  if (location.isBase && location.name === "Baza") return i18n.t("base");
  if (location.name === `Lokacija ${location.code}`)
    return i18n.t("locationName", { code: location.code });
  return location.name;
}

export function vehicleName(vehicle: Vehicle): string {
  return vehicle.name === `Kamion ${vehicle.code}`
    ? i18n.t("truckName", { code: vehicle.code })
    : vehicle.name;
}
