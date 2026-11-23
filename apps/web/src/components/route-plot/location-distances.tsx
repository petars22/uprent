import { count, km, locationName } from "@/utils/format";
import { distanceTenths, type Location } from "@up-rent/shared";
import { useTranslation } from "react-i18next";

export function LocationDistances({
  location,
  base,
  locations,
}: {
  location: Location;
  base?: Location;
  locations: Location[];
}) {
  const { t } = useTranslation();
  const others = locations.filter(
    ({ code, isBase }) => code !== location.code && !isBase,
  );
  return (
    <>
      <p className="font-semibold">
        {location.code} · {locationName(location)}
      </p>
      <p className="mb-2 text-xs text-muted-foreground">
        ({count(location.xKm)}; {count(location.yKm)}) km
      </p>
      <dl className="space-y-1">
        {base && (
          <div className="mb-2 flex justify-between gap-3 border-b pb-2 font-semibold">
            <dt>{t("depotDistance", { code: base.code })}</dt>
            <dd className="shrink-0 tabular-nums">
              {km(distanceTenths(location, base) / 10)}
            </dd>
          </div>
        )}
        {others.map((other) => (
          <div className="flex justify-between gap-3" key={other.code}>
            <dt>{other.code}</dt>
            <dd className="shrink-0 tabular-nums">
              {km(distanceTenths(location, other) / 10)}
            </dd>
          </div>
        ))}
      </dl>
    </>
  );
}
