const integer = new Intl.NumberFormat("hr-HR");
const decimal = new Intl.NumberFormat("hr-HR", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const dateTime = new Intl.DateTimeFormat("hr-HR", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Europe/Zagreb",
});

export const count = (value: number) => integer.format(value);
export const kg = (value: number) => `${count(value)} kg`;
export const km = (value: number) => `${decimal.format(value)} km`;
export const minutes = (value: number) => `${decimal.format(value)} min`;
export const percent = (value: number) => `${decimal.format(value)} %`;
export const date = (iso: string) => dateTime.format(new Date(iso));
