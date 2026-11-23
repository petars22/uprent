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
