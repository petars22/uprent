import type { Point } from "@/utils/route-plot";
import { type Location } from "@up-rent/shared";
import { Tooltip } from "antd";
import { useTranslation } from "react-i18next";
import { LocationDistances } from "./location-distances";

export function LocationMarker({
  location,
  locations,
  base,
  position,
  selected,
  onSelect,
}: {
  location: Location;
  locations: Location[];
  base?: Location;
  position: Point;
  selected: boolean;
  onSelect?: (code: string) => void;
}) {
  const { t } = useTranslation();
  const { x, y } = position;
  return (
    <Tooltip
      key={location.code}
      placement="right"
      mouseEnterDelay={0.2}
      mouseLeaveDelay={0.15}
      title={
        <LocationDistances
          location={location}
          base={base}
          locations={locations}
        />
      }
      styles={{
        root: { maxWidth: 240 },
        container: {
          maxHeight: "min(20rem, 70dvh)",
          overflowY: "auto",
        },
      }}
    >
      <g
        transform={`translate(${x} ${y})`}
        className={onSelect ? "cursor-pointer outline-ring" : "outline-ring"}
        role={onSelect ? "button" : undefined}
        tabIndex={0}
        aria-pressed={onSelect ? selected : undefined}
        aria-label={
          onSelect
            ? t("locationStops", { code: location.code })
            : t("locationName", { code: location.code })
        }
        onClick={onSelect ? () => onSelect(location.code) : undefined}
        onPointerDown={
          onSelect ? (event) => event.stopPropagation() : undefined
        }
        onKeyDown={
          onSelect
            ? (event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onSelect(location.code);
                }
              }
            : undefined
        }
      >
        <circle r="15" fill="transparent" />
        {selected && (
          <circle
            r="11"
            fill="var(--color-accent)"
            stroke="var(--color-emphasis)"
          />
        )}
        {location.isBase ? (
          <rect
            x="-6"
            y="-6"
            width="12"
            height="12"
            rx="2"
            fill="var(--color-foreground)"
            stroke="var(--color-inset)"
            strokeWidth="2"
          />
        ) : (
          <circle
            r="4.5"
            fill="var(--color-card)"
            stroke="var(--color-muted-foreground)"
            strokeWidth="2"
          />
        )}
        <text
          x="9"
          y="-6"
          fontWeight="700"
          fontSize="13"
          fill="var(--color-foreground)"
          stroke="var(--color-inset)"
          strokeWidth="3"
          paintOrder="stroke"
        >
          {location.code}
        </text>
      </g>
    </Tooltip>
  );
}
