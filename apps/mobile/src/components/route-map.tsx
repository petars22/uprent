import {
  distanceTenths,
  type Location,
  type PlannedRoute,
} from "@up-rent/shared";
import { routeColors } from "@up-rent/shared/vehicle-color";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import Svg, {
  Circle,
  Line,
  Polyline,
  Rect,
  Text as SvgText,
} from "react-native-svg";
import { km, locationName } from "@/lib/format";
import { usePreferences } from "@/lib/preferences";
import { Button, Label, Panel, styles } from "./ui";

const mapWidth = 480;
const mapHeight = 330;

export function RouteMap({
  locations,
  routes = [],
  selectedCode,
  onSelect,
  showDistances = true,
}: {
  locations: Location[];
  routes?: PlannedRoute[];
  selectedCode?: string;
  onSelect?: (code: string) => void;
  showDistances?: boolean;
}) {
  const { t } = useTranslation();
  const { colors } = usePreferences();
  const lineColors = routeColors(routes);
  const [localSelection, setLocalSelection] = useState<string>();
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [pixelWidth, setPixelWidth] = useState(mapWidth);
  const [showAll, setShowAll] = useState(false);
  const drag = useRef({ x: 0, y: 0, pan });
  const selected =
    locations.find(
      (location) => location.code === (selectedCode ?? localSelection),
    ) ?? locations.find((location) => location.isBase);
  const base = locations.find((location) => location.isBase);

  if (!locations.length) return null;
  const xs = locations.map((location) => location.xKm);
  const ys = locations.map((location) => location.yKm);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const scale = Math.min(
    (mapWidth - 70) / Math.max(1, maxX - minX),
    (mapHeight - 65) / Math.max(1, maxY - minY),
  );
  const points = new Map(
    locations.map((location) => [
      location.code,
      {
        x: mapWidth / 2 + (location.xKm - (minX + maxX) / 2) * scale,
        y: mapHeight / 2 - (location.yKm - (minY + maxY) / 2) * scale,
      },
    ]),
  );
  const width = mapWidth / zoom;
  const height = mapHeight / zoom;
  const left = (mapWidth - width) / 2 + pan.x;
  const top = (mapHeight - height) / 2 + pan.y;

  function select(code: string) {
    setLocalSelection(code);
    onSelect?.(code);
  }
  function changePan(x: number, y: number) {
    setPan({ x, y });
  }

  return (
    <Panel>
      <Label size="section">
        {t(routes.length ? "routeMap" : "locationLayout")}
      </Label>
      <Label size="subtle">
        {t(routes.length ? "routeMapHelp" : "cartesianCoordinates")}
      </Label>
      <View style={styles.row}>
        <Button
          title={t("zoomIn")}
          disabled={zoom >= 8}
          onPress={() => {
            const point = selected && points.get(selected.code);
            if (zoom === 1 && point)
              changePan(point.x - mapWidth / 2, point.y - mapHeight / 2);
            setZoom(Math.min(8, zoom * 1.4));
          }}
        />
        <Button
          title={t("zoomOut")}
          disabled={zoom <= 1}
          onPress={() => {
            const next = Math.max(1, zoom / 1.4);
            setZoom(next);
            if (next === 1) changePan(0, 0);
          }}
        />
        <Button
          title={t("resetView")}
          onPress={() => {
            changePan(0, 0);
            setZoom(1);
          }}
        />
      </View>
      <View
        onLayout={(event) =>
          setPixelWidth(Math.max(1, event.nativeEvent.layout.width))
        }

        onStartShouldSetResponderCapture={({ nativeEvent }) => {
          drag.current = { x: nativeEvent.pageX, y: nativeEvent.pageY, pan };
          return false;
        }}
        onMoveShouldSetResponder={({ nativeEvent }) =>
          zoom > 1 &&
          Math.hypot(
            nativeEvent.pageX - drag.current.x,
            nativeEvent.pageY - drag.current.y,
          ) > 6
        }
        onResponderMove={({ nativeEvent }) => {
          const origin = drag.current;
          const ratio = mapWidth / pixelWidth / zoom;
          changePan(
            origin.pan.x - (nativeEvent.pageX - origin.x) * ratio,
            origin.pan.y - (nativeEvent.pageY - origin.y) * ratio,
          );
        }}
        onResponderTerminationRequest={() => false}

        style={{ aspectRatio: mapWidth / mapHeight }}
      >
        <Svg
          width="100%"
          height="100%"
          viewBox={left + " " + top + " " + width + " " + height}
          accessibilityLabel={t(routes.length ? "routePlot" : "locationPlot")}
        >
          <Rect
            x={left}
            y={top}
            width={width}
            height={height}
            fill={colors.background}
          />
          {Array.from({ length: 9 }, (_, index) => index).map((index) => (
            <Line
              key={"x" + index}
              x1={left + (index * width) / 8}
              y1={top}
              x2={left + (index * width) / 8}
              y2={top + height}
              stroke={colors.border}
              strokeWidth={0.5 / zoom}
            />
          ))}
          {Array.from({ length: 7 }, (_, index) => index).map((index) => (
            <Line
              key={"y" + index}
              x1={left}
              y1={top + (index * height) / 6}
              x2={left + width}
              y2={top + (index * height) / 6}
              stroke={colors.border}
              strokeWidth={0.5 / zoom}
            />
          ))}
          {routes.map((route, index) => (
            <Polyline
              key={route.vehicleCode}
              points={route.stops
                .flatMap((stop) => {
                  const point = points.get(stop.locationCode);
                  return point ? [point.x + "," + point.y] : [];
                })
                .join(" ")}
              fill="none"
              stroke={lineColors.get(route.vehicleCode)}
              strokeWidth={2.6 / zoom}
              strokeDasharray={index % 2 ? [5 / zoom, 3 / zoom] : undefined}
            />
          ))}
          {locations.map((location) => {
            const point = points.get(location.code);
            if (!point) return null;
            return (
              <Circle
                key={location.code}
                cx={point.x}
                cy={point.y}
                r={(location.code === selected?.code ? 7 : 4) / zoom}
                stroke={colors.muted}
                strokeWidth={1.5 / zoom}
                fill={
                  location.isBase || location.code === selected?.code
                    ? colors.accent
                    : colors.panel
                }
                onPress={() => select(location.code)}
              />
            );
          })}
          {locations.map((location) => {
            const point = points.get(location.code);
            return (
              point && (
                <SvgText
                  key={location.code}
                  x={point.x + 7 / zoom}
                  y={point.y - 6 / zoom}
                  fill={colors.ink}
                  fontSize={12 / zoom}
                  onPress={() => select(location.code)}
                >
                  {location.code}
                </SvgText>
              )
            );
          })}
        </Svg>
      </View>
      {routes.length > 0 && (
        <View style={styles.row}>
          {routes.map((route) => (
            <View key={route.vehicleCode} style={styles.row}>
              <View
                style={{
                  width: 12,
                  height: 4,
                  backgroundColor: lineColors.get(route.vehicleCode),
                }}
              />
              <Label size="subtle">
                {t("truckName", { code: route.vehicleCode })}
              </Label>
            </View>
          ))}
        </View>
      )}
      <View style={styles.row}>
        {locations.map((location) => (
          <Button
            key={location.code}
            title={location.code}
            kind={location.code === selected?.code ? "primary" : "secondary"}
            onPress={() => select(location.code)}
          />
        ))}
      </View>
      {selected && showDistances && (
        <>
          <Label size="section">
            {selected.code} · {locationName(selected)}
          </Label>
          <Label size="subtle">
            X {km(selected.xKm)} · Y {km(selected.yKm)}
          </Label>
          {base && (
            <Label>
              {t("depotDistance", { code: base.code })} ·{" "}
              {km(distanceTenths(selected, base) / 10)}
            </Label>
          )}
          <Button
            title={t("mobile.locationDistances")}
            onPress={() => setShowAll(!showAll)}
          />
          {showAll &&
            locations
              .filter((location) => location.code !== selected.code)
              .map((location) => (
                <Label key={location.code} size="subtle">
                  {location.code} ·{" "}
                  {km(distanceTenths(selected, location) / 10)}
                </Label>
              ))}
        </>
      )}
    </Panel>
  );
}
