import {
  GOOGLE_ALGORITHM,
  type Location,
  type SavedRun,
  type Vehicle,
} from "./index";

export function createFormat(
  getLanguage: () => "hr" | "en",
  translate: (key: string, values?: Record<string, string>) => string,
) {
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

  const current = () => formats[getLanguage()];

  const count = (value: number) => current().integer.format(value);
  const kg = (value: number) => `${count(value)} kg`;
  const km = (value: number) => `${current().decimal.format(value)} km`;
  function duration(value: number): string {
    const totalMinutes = Math.round(value);
    const hours = Math.floor(totalMinutes / 60);
    return `${count(hours)} h ${count(totalMinutes % 60)} min`;
  }
  const percent = (value: number) => current().percent.format(value / 100);
  const date = (iso: string) => current().dateTime.format(new Date(iso));

  const scheduleTimeZone = formats.hr.scheduleTime.resolvedOptions().timeZone;
  const scheduleStart = (iso: string) =>
    current().scheduleDate.format(new Date(iso));

  function scheduleTime(iso: string | null, elapsedMinutes: number): string {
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

  function locationName(location: Location): string {
    if (location.isBase && location.name === "Baza") return translate("base");
    if (location.name === `Lokacija ${location.code}`)
      return translate("locationName", { code: location.code });
    return location.name;
  }

  function vehicleName(vehicle: Vehicle): string {
    return vehicle.name === `Kamion ${vehicle.code}`
      ? translate("truckName", { code: vehicle.code })
      : vehicle.name;
  }

  function trafficReport(run: SavedRun) {
    if (run.algorithm !== GOOGLE_ALGORITHM) return null;
    const traffic = run.diagnostics.traffic;
    if (!traffic)
      return { warning: false, lines: [translate("trafficLegacy")] };
    if (traffic.roadLegs === 0)
      return { warning: false, lines: [translate("trafficNoLegs")] };
    const lines = [
      translate("trafficTravel", {
        duration: duration(
          run.routes.reduce((sum, route) => sum + route.drivingMinutes, 0),
        ),
      }),
    ];
    if (traffic.vehiclesAtRisk.length) {
      lines.push(
        translate("trafficRisk", {
          vehicles: traffic.vehiclesAtRisk
            .map((code) => {
              const vehicle = run.input.vehicles.find((v) => v.code === code);
              return vehicle ? vehicleName(vehicle) : code;
            })
            .join(", "),
        }),
      );
    } else if (traffic.unavailableLegs < traffic.roadLegs) {
      lines.push(translate("trafficNoConflict"));
    }
    if (traffic.unavailableLegs)
      lines.push(
        translate("trafficMissing", {
          missing: count(traffic.unavailableLegs),
          total: count(traffic.roadLegs),
        }),
      );
    return {
      warning: traffic.vehiclesAtRisk.length > 0 || traffic.unavailableLegs > 0,
      lines,
    };
  }

  return {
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
  };
}
