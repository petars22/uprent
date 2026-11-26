import {
  vehicleDriverCodes,
  type Driver,
  type PlanningInput,
} from "@up-rent/shared";
import { ApiError } from "../middleware/errors.js";

const minute = 60_000;
const day = 1440 * minute;
const localTime = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/Zagreb",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

function shiftDate(date: string, days: number) {
  return new Date(Date.parse(date) + days * day).toISOString().slice(0, 10);
}

function localTimestamp(date: string, clock: string) {
  const wallTime = `${date} ${clock}`;
  const utc = Date.parse(`${date}T${clock}:00Z`);
  for (const probe of [utc - day, utc + day]) {
    const localAsUtc = Date.parse(
      localTime.format(probe).replace(" ", "T") + ":00Z",
    );
    const candidate = utc - (localAsUtc - probe);
    if (localTime.format(candidate) === wallTime) return candidate;
  }
  throw new ApiError(
    422,
    "INVALID_SHIFT_TIME",
    `Vrijeme ${clock} nije dostupno na datum ${date} zbog promjene sata.`,
  );
}

function availability(
  start: number,
  from?: string | null,
  until?: string | null,
) {
  const [date, clock] = localTime.format(start).split(" ");
  const overnight = from != null && until != null && from > until;
  const startDate = overnight && clock < until ? shiftDate(date, -1) : date;
  const endDate = overnight ? shiftDate(startDate, 1) : date;
  return {
    from: from ? localTimestamp(startDate, from) : start,
    until: until ? localTimestamp(endDate, until) : Infinity,
  };
}

export function googleFleet(
  input: PlanningInput,
  start: string,
  drivers: Driver[],
) {
  const timestamp = Math.floor(Date.parse(start) / 1000) * 1000;
  const byCode = new Map(drivers.map((driver) => [driver.code, driver]));
  const requiresDriver = input.vehicles.some(
    (vehicle) => vehicleDriverCodes(vehicle).length > 0,
  );
  const rules = input.rules;
  const workMinutes =
    rules.maxDrivingMinutes +
    (rules.pickupMinutes + rules.deliveryMinutes) * input.orders.length +
    1;
  const slots = input.vehicles.map((vehicle) => {
    const driverCodes = vehicleDriverCodes(vehicle);
    const vehicleHours = availability(
      timestamp,
      vehicle.availableFrom,
      vehicle.availableUntil,
    );
    const interval = vehicle.breakAfterDrivingMinutes;
    const duration = vehicle.breakMinutes;
    if ((interval == null) !== (duration == null))
      throw new ApiError(
        422,
        "INCOMPLETE_BREAK_RULE",
        `Za vozilo ${vehicle.code} unesite razmak između pauza i trajanje pauze.`,
      );
    const routeMinutes =
      interval && duration
        ? Math.min(
            1440,
            workMinutes + Math.ceil(workMinutes / interval) * duration,
          )
        : workMinutes;
    function slot(driver?: Driver) {
      const driverHours = availability(
        timestamp,
        driver?.shiftStart,
        driver?.shiftEnd,
      );
      const from = Math.max(timestamp, vehicleHours.from, driverHours.from);
      let until = Math.min(
        vehicleHours.until,
        driverHours.until,
        from + routeMinutes * minute,
      );
      if (interval && duration && until - from < (interval + duration) * minute)
        until = Math.min(until, from + interval * minute);
      const maxDrivingMinutes = rules.maxDrivingMinutes;
      return {
        from,
        until,
        maxDrivingMinutes,
        available: until > from && maxDrivingMinutes > 0,
      };
    }
    const candidates = driverCodes.flatMap((code) => {
      const driver = byCode.get(code);
      if (!driver) return [];
      const window = slot(driver);
      return window.available
        ? [{ code: driver.code, name: driver.name, ...window }]
        : [];
    });
    const drivingPotential = (candidate: ReturnType<typeof slot>) =>
      Math.min(
        candidate.maxDrivingMinutes,
        (candidate.until - candidate.from) / minute,
      );
    candidates.sort(
      (a, b) =>
        drivingPotential(b) - drivingPotential(a) ||
        a.from - b.from ||
        b.until - a.until ||
        a.code.localeCompare(b.code),
    );
    return {
      vehicle,
      interval,
      duration,
      fallback: slot(),
      candidates,
      assignedCount: driverCodes.length,
    };
  });

  // Match distinct drivers to as many vehicles as possible. If a preferred
  // driver is taken, move that driver's vehicle to an alternate when possible.
  type Candidate = (typeof slots)[number]["candidates"][number];
  const selectedDrivers = new Map<number, Candidate>();
  const vehicleByDriver = new Map<string, number>();
  function assign(vehicleIndex: number, seen: Set<string>): boolean {
    const candidates = slots[vehicleIndex].candidates.filter(
      (driver) => !seen.has(driver.code),
    );
    const free = candidates.find((driver) => !vehicleByDriver.has(driver.code));
    if (free) {
      vehicleByDriver.set(free.code, vehicleIndex);
      selectedDrivers.set(vehicleIndex, free);
      return true;
    }
    for (const driver of candidates) {
      if (seen.has(driver.code)) continue;
      seen.add(driver.code);
      const otherVehicle = vehicleByDriver.get(driver.code)!;
      if (assign(otherVehicle, seen)) {
        vehicleByDriver.set(driver.code, vehicleIndex);
        selectedDrivers.set(vehicleIndex, driver);
        return true;
      }
    }
    return false;
  }
  const byFewestDrivers = slots
    .map((_, index) => index)
    .sort((a, b) => slots[a].candidates.length - slots[b].candidates.length);
  for (const index of byFewestDrivers) assign(index, new Set());

  return slots.map(
    (
      { vehicle, interval, duration, fallback, candidates, assignedCount },
      index,
    ) => {
      const selected = selectedDrivers.get(index);
      const {
        from,
        until,
        maxDrivingMinutes,
        available: windowAvailable,
      } = selected ?? fallback;
      const available =
        windowAvailable && (!requiresDriver || selected !== undefined);
      const spanMinutes = (until - from) / minute;
      const breakCount =
        available && interval && duration
          ? Math.max(
              0,
              Math.ceil((spanMinutes - interval) / (interval + duration)),
            )
          : 0;
      if (breakCount > 48)
        throw new ApiError(
          422,
          "INVALID_BREAK_RULE",
          `Za vozilo ${vehicle.code} unesite veći razmak između pauza.`,
        );
      const breakRule =
        breakCount && interval && duration
          ? {
              breakRequests: Array.from({ length: breakCount }, () => ({
                earliestStartTime: new Date(from).toISOString(),
                latestStartTime: new Date(
                  until - duration * minute,
                ).toISOString(),
                minDuration: duration * 60 + "s",
              })),
              frequencyConstraints: [
                {
                  minBreakDuration: duration * 60 + "s",
                  maxInterBreakDuration: interval * 60 + "s",
                },
              ],
            }
          : undefined;
      return {
        from,
        until,
        available,
        maxDrivingMinutes,
        breakRule,
        assignedCount,
        selected,
        candidates,
      };
    },
  );
}
