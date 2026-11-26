import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { WebView } from "react-native-webview";
import { View } from "react-native";
import { Button, Label } from "./ui";
import type { RoadMapData, RoadMapEvent } from "@up-rent/shared/road-map";
export function GoogleRoadMap({
  data,
  onEvent,
}: {
  data: RoadMapData;
  onEvent?: (event: RoadMapEvent) => void;
}) {
  const { i18n, t } = useTranslation();
  const ref = useRef<WebView<object>>(null);
  const base = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/$/, "");
  const uri = base + "/google-map?lang=" + encodeURIComponent(i18n.language);
  const [failedUri, setFailedUri] = useState<string>();
  const payload = JSON.stringify(data);
  const send = useCallback(
    () =>
      ref.current?.injectJavaScript("window.showPlan?.(" + payload + ");true;"),
    [payload],
  );
  useEffect(() => {
    send();
  }, [send]);
  if (!base) return <Label>{t("mobile.apiAddress")}</Label>;
  if (failedUri === uri)
    return (
      <View style={{ gap: 8 }}>
        <Label>{t("mobile.mapUnavailable")}</Label>
        <Button title={t("retry")} onPress={() => setFailedUri(undefined)} />
      </View>
    );
  return (
    <View style={{ height: data.mode === "pick" ? 240 : 400 }}>
      <WebView<object>
        key={uri}
        ref={ref}
        source={{ uri }}
        onLoadEnd={send}
        onError={() => setFailedUri(uri)}
        onHttpError={({ nativeEvent }) => {
          if (nativeEvent.url === uri) setFailedUri(uri);
        }}
        onShouldStartLoadWithRequest={(request) =>
          request.isTopFrame === false ||
          request.url === uri ||
          request.url === "about:blank"
        }
        onMessage={({ nativeEvent }) => {
          try {
            const event = JSON.parse(nativeEvent.data);
            if (event?.type === "ready") send();
            else if (event?.type === "pick" || event?.type === "select")
              onEvent?.(event);
          } catch {
            return;
          }
        }}
      />
    </View>
  );
}
