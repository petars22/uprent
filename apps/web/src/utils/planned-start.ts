import type { Dayjs } from "dayjs";

export function combinePlannedStart(date: Dayjs, time: Dayjs) {
  const start = date
    .hour(time.hour())
    .minute(time.minute())
    .second(0)
    .millisecond(0);
  // Daylight saving can cause some local times to be skipped.
  if (
    !start.isValid() ||
    start.hour() !== time.hour() ||
    start.minute() !== time.minute()
  )
    return undefined;
  return start.toISOString();
}
