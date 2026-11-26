import Svg, { Path } from "react-native-svg";
import type { ColorValue } from "react-native";

const paths = {
  overview: "M3 11 12 4l9 7v9h-6v-6H9v6H3z",
  planner:
    "M7 7h9a4 4 0 0 1 0 8H8m3-3-3 3 3 3M7 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0zm14 11h-5",
  history: "M3 12a9 9 0 1 1 3 7M3 7v5h5m4-5v5l3 2",
  analytics: "M4 3v17h17M8 16v-4m5 4V8m5 8V5",
  account:
    "M5 20v-1a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v1m-3-12a4 4 0 1 1-8 0 4 4 0 0 1 8 0z",
};

export function NavigationIcon({
  name,
  color,
  size = 24,
}: {
  name: keyof typeof paths;
  color: ColorValue;
  size?: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d={paths[name]}
        fill="none"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
