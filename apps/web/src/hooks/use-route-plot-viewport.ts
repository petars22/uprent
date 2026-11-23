import { height, width, type Point } from "@/utils/route-plot";
import { type Location } from "@up-rent/shared";
import type { KeyboardEvent } from "react";
import { useRef, useState, type PointerEvent } from "react";
interface View {
  center: Point;
  zoom: number;
}
export const maxZoom = 64;

const panKeys = new Map<string, Point>([
  ["ArrowLeft", { x: -1, y: 0 }],
  ["ArrowRight", { x: 1, y: 0 }],
  ["ArrowDown", { x: 0, y: -1 }],
  ["ArrowUp", { x: 0, y: 1 }],
]);

export function useRoutePlotViewport(
  locations: Location[],
  selected: string | undefined,
  base: Location | undefined,
) {
  const [view, setView] = useState<View | null>(null);
  const drag = useRef<{
    pointerId: number;
    start: Point;
    view: View;
    pixelsPerKm: number;
  } | null>(null);
  const inset = 36;
  const minX = Math.min(0, ...locations.map(({ xKm }) => xKm));
  const maxX = Math.max(0, ...locations.map(({ xKm }) => xKm));
  const minY = Math.min(0, ...locations.map(({ yKm }) => yKm));
  const maxY = Math.max(0, ...locations.map(({ yKm }) => yKm));
  const fitScale = Math.min(
    (width - inset * 2) / Math.max(1, maxX - minX),
    (height - inset * 2) / Math.max(1, maxY - minY),
  );
  const fitCenter = { x: (maxX + minX) / 2, y: (maxY + minY) / 2 };
  const zoom = view?.zoom ?? 1;
  const { x: centerX, y: centerY } = view?.center ?? fitCenter;
  const scale = fitScale * zoom;

  function changeZoom(factor: number) {
    setView((current) => {
      const nextZoom = Math.min(maxZoom, (current?.zoom ?? 1) * factor);
      if (nextZoom <= 1) return null;
      const focus = locations.find(({ code }) => code === selected) ?? base;
      return {
        zoom: nextZoom,
        center:
          current?.center ??
          (focus ? { x: focus.xKm, y: focus.yKm } : fitCenter),
      };
    });
  }

  function startDrag(event: PointerEvent<SVGSVGElement>) {
    if (!view || !event.isPrimary || event.button !== 0) return;
    const pixelsPerUnit = event.currentTarget.getScreenCTM()?.a;
    if (!pixelsPerUnit || !scale) return;
    drag.current = {
      pointerId: event.pointerId,
      start: { x: event.clientX, y: event.clientY },
      view,
      pixelsPerKm: pixelsPerUnit * scale,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function moveDrag(event: PointerEvent<SVGSVGElement>) {
    const active = drag.current;
    if (!active || active.pointerId !== event.pointerId) return;
    setView({
      zoom: active.view.zoom,
      center: {
        x:
          active.view.center.x -
          (event.clientX - active.start.x) / active.pixelsPerKm,
        y:
          active.view.center.y +
          (event.clientY - active.start.y) / active.pixelsPerKm,
      },
    });
  }
  const plot = (x: number, y: number): Point => ({
    x: width / 2 + (x - centerX) * scale,
    y: height / 2 - (y - centerY) * scale,
  });
  const left = centerX - width / (2 * scale);
  const right = centerX + width / (2 * scale);
  const bottom = centerY - height / (2 * scale);
  const top = centerY + height / (2 * scale);
  function panWithKeyboard(event: KeyboardEvent<SVGSVGElement>) {
    if (!view || event.target !== event.currentTarget) return;
    const offset = panKeys.get(event.key);
    if (!offset) return;
    event.preventDefault();
    setView({
      ...view,
      center: {
        x: centerX + (offset.x * 40) / scale,
        y: centerY + (offset.y * 40) / scale,
      },
    });
  }
  function stopDrag(event: PointerEvent<SVGSVGElement>) {
    if (drag.current?.pointerId === event.pointerId) drag.current = null;
  }
  return {
    zoom,
    zoomed: view !== null,
    plot,
    left,
    right,
    bottom,
    top,
    changeZoom,
    reset: () => setView(null),
    startDrag,
    moveDrag,
    stopDrag,
    panWithKeyboard,
  };
}
