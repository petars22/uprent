import { count } from "@/utils/format";
import { gridSteps, height, width, type Point } from "@/utils/route-plot";

export function PlotGrid({
  plot,
  left,
  right,
  bottom,
  top,
}: {
  plot: (x: number, y: number) => Point;
  left: number;
  right: number;
  bottom: number;
  top: number;
}) {
  const gridTarget = Math.max((right - left) / 10, (top - bottom) / 7, 1);
  const magnitude = 10 ** Math.floor(Math.log10(gridTarget));
  const step =
    ([1, 2, 5, 10].find((factor) => factor * magnitude >= gridTarget) ?? 10) *
    magnitude;
  return (
    <>
      {gridSteps(left, right, step).map((x) => {
        const position = plot(x, 0).x;
        return (
          <g key={x}>
            <line
              x1={position}
              x2={position}
              y1="0"
              y2={height}
              stroke={x === 0 ? "var(--color-input)" : "var(--color-border)"}
            />
            <text
              x={position + 4}
              y={height - 9}
              fill="var(--color-muted-foreground)"
              fontSize="12"
            >
              {count(x)}
            </text>
          </g>
        );
      })}
      {gridSteps(bottom, top, step).map((y) => {
        const position = plot(0, y).y;
        return (
          <g key={y}>
            <line
              y1={position}
              y2={position}
              x1="0"
              x2={width}
              stroke={y === 0 ? "var(--color-input)" : "var(--color-border)"}
            />
            <text
              x="7"
              y={position - 4}
              fill="var(--color-muted-foreground)"
              fontSize="12"
            >
              {count(y)}
            </text>
          </g>
        );
      })}
      <text
        x={width - 7}
        y={height - 9}
        textAnchor="end"
        fill="var(--color-muted-foreground)"
        fontSize="12"
      >
        X (km)
      </text>
      <text x="7" y="14" fill="var(--color-muted-foreground)" fontSize="12">
        Y (km)
      </text>
    </>
  );
}
