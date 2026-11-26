import type { Location, PlannedRoute } from "@up-rent/shared";
import { googleDirectionsLinks } from "@up-rent/shared/google-directions";
import { openURL } from "expo-linking";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, View } from "react-native";
import { Button, styles } from "./ui";

export function GoogleDirections({
  stops,
  locations,
}: {
  stops: PlannedRoute["stops"];
  locations: Location[];
}) {
  const { t } = useTranslation();
  const [showBrowserParts, setShowBrowserParts] = useState(false);
  const links = googleDirectionsLinks(stops, locations, "app");
  if (!links.length) return null;
  const browserLinks = showBrowserParts
    ? googleDirectionsLinks(stops, locations, "browser")
    : [];
  function open(href: string) {
    void openURL(href).catch(() => Alert.alert(t("openGoogleMapsFailed")));
  }
  return (
    <View style={{ gap: 8 }}>
      <View style={styles.row}>
        {links.map((href, index) => (
          <Button
            key={index}
            title={t(
              links.length === 1
                ? "openRouteInGoogleMaps"
                : "openRoutePartInGoogleMaps",
              {
                part: index + 1,
                total: links.length,
              },
            )}
            onPress={() => open(href)}
          />
        ))}
      </View>
      {stops.length > 5 && (
        <Button
          title={t(
            showBrowserParts
              ? "hideGoogleMapsBrowserParts"
              : "googleMapsBrowserParts",
          )}
          onPress={() => setShowBrowserParts(!showBrowserParts)}
        />
      )}
      {browserLinks.length > 0 && (
        <View style={styles.row}>
          {browserLinks.map((href, index) => (
            <Button
              key={index}
              title={t("googleMapsRoutePart", {
                part: index + 1,
                total: browserLinks.length,
              })}
              onPress={() => open(href)}
            />
          ))}
        </View>
      )}
    </View>
  );
}
