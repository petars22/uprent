import { useCallback, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import type { RoadMapData, RoadMapEvent } from "@up-rent/shared/road-map";
export function GoogleRoadMap({
  data,
  onEvent,
}: {
  data: RoadMapData;
  onEvent?: (e: RoadMapEvent) => void;
}) {
  const { i18n, t } = useTranslation();
  const ref = useRef<HTMLIFrameElement>(null);
  const url = new URL(
    (import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/$/, "") +
      "/google-map",
    window.location.origin,
  );
  url.searchParams.set("lang", i18n.language);
  const origin = url.origin;
  const payload = JSON.stringify(data);
  const send = useCallback(
    () =>
      ref.current?.contentWindow?.postMessage(
        { source: "uprent-plan", model: JSON.parse(payload) },
        origin,
      ),
    [origin, payload],
  );
  useEffect(() => {
    send();
  }, [send]);
  useEffect(() => {
    const listener = (e: MessageEvent) => {
      if (
        e.origin === origin &&
        e.source === ref.current?.contentWindow &&
        e.data?.source === "uprent-map"
      )
        onEvent?.(e.data.event);
    };
    window.addEventListener("message", listener);
    return () => window.removeEventListener("message", listener);
  }, [onEvent, origin]);
  return (
    <iframe
      title={t("googleMap")}
      ref={ref}
      src={url.href}
      onLoad={send}
      style={{
        width: "100%",
        height: data.mode === "pick" ? 240 : 430,
        border: 0,
        borderRadius: 8,
      }}
    />
  );
}
