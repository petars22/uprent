import type { PlannedRoute } from "./index.js";

// Concrete colors work on Google Maps, native SVG and HTML alike.
const roadColors = [
  "#2463cf",
  "#d45b08",
  "#8d42bc",
  "#00836d",
  "#c52a65",
  "#69730a",
];

export function routeColors(routes: Pick<PlannedRoute, "vehicleCode">[]) {
  const codes = [...new Set(routes.map((route) => route.vehicleCode))].sort();
  const colors = new Map<string, string>();
  const available = roadColors.filter((color, index) => {
    const code = String.fromCharCode(65 + index);
    if (!codes.includes(code)) return true;
    colors.set(code, color);
    return false;
  });
  let extra = 0;
  for (const code of codes) {
    if (!colors.has(code)) {
      colors.set(
        code,
        available.shift() ??
          `hsl(${(197 + extra++ * 137.507764) % 360}, 72%, 40%)`,
      );
    }
  }
  return colors;
}

const firstVehicleColors = [
  "var(--color-truck-a)",
  "var(--color-truck-b)",
  "var(--color-truck-c)",
  "var(--color-truck-d)",
];

export function vehicleColor(index: number): string {
  if (index < firstVehicleColors.length) return firstVehicleColors[index];

  // Golden-angle spacing spreads successive vehicles around the color wheel.
  const hue = (221 + (index - firstVehicleColors.length) * 137.507764) % 360;
  return `light-dark(hsl(${hue} 72% 33%), hsl(${hue} 80% 74%))`;
}
