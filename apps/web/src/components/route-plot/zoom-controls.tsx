import { maxZoom } from "@/hooks/use-route-plot-viewport";
import { Button } from "antd";
import { Minus, Plus, RotateCcw } from "lucide-react";
import { useTranslation } from "react-i18next";

export function ZoomControls({
  zoom,
  changeZoom,
  reset,
}: {
  zoom: number;
  changeZoom: (factor: number) => void;
  reset: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div
      className="flex flex-wrap items-center gap-2"
      role="group"
      aria-label={t("zoomControls")}
    >
      <Button
        size="small"
        icon={<Minus size={16} aria-hidden />}
        aria-label={t("zoomOut")}
        onClick={() => changeZoom(0.5)}
        disabled={zoom === 1}
      />
      <span
        className="min-w-12 text-center text-sm tabular-nums text-muted-foreground"
        aria-live="polite"
      >
        {zoom * 100}%
      </span>
      <Button
        size="small"
        icon={<Plus size={16} aria-hidden />}
        aria-label={t("zoomIn")}
        onClick={() => changeZoom(2)}
        disabled={zoom >= maxZoom}
      />
      <Button
        type="text"
        size="small"
        icon={<RotateCcw size={16} aria-hidden />}
        onClick={reset}
        disabled={zoom === 1}
      >
        {t("resetView")}
      </Button>
    </div>
  );
}
