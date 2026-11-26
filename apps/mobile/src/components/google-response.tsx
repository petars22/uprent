import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Platform, ScrollView, StyleSheet, Text } from "react-native";
import { usePreferences } from "@/lib/preferences";
import { Button, Panel } from "./ui";

export function GoogleResponse({ body }: { body: unknown }) {
  const { t } = useTranslation();
  const { colors } = usePreferences();
  const [open, setOpen] = useState(false);
  return (
    <Panel>
      <Button
        title={t(open ? "hideGoogleResponse" : "googleResponse")}
        onPress={() => setOpen(!open)}
      />
      {open && (
        <ScrollView nestedScrollEnabled style={styles.scroll}>
          <Text selectable style={[styles.json, { color: colors.ink }]}>
            {JSON.stringify(body, null, 2)}
          </Text>
        </ScrollView>
      )}
    </Panel>
  );
}

const styles = StyleSheet.create({
  scroll: { maxHeight: 320 },
  json: {
    fontFamily: Platform.select({ ios: "Menlo", default: "monospace" }),
    fontSize: 12,
    lineHeight: 17,
  },
});
