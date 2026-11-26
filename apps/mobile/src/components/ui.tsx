import type { ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from "react-native";
import { useTranslation } from "react-i18next";
import { usePreferences } from "@/lib/preferences";
import { errorMessage } from "@/lib/error-message";

export function Screen({ children }: { children: ReactNode }) {
  const { colors } = usePreferences();
  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.screen}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  );
}

export function Panel({ children }: { children: ReactNode }) {
  const { colors } = usePreferences();
  return (
    <View
      style={[
        styles.panel,
        { backgroundColor: colors.panel, borderColor: colors.border },
      ]}
    >
      {children}
    </View>
  );
}

export function Label({
  children,
  size = "body",
}: {
  children: ReactNode;
  size?: "title" | "section" | "body" | "subtle";
}) {
  const { colors } = usePreferences();
  return (
    <Text
      style={[
        styles[size],
        { color: size === "subtle" ? colors.muted : colors.ink },
      ]}
    >
      {children}
    </Text>
  );
}

export function Button({
  title,
  onPress,
  kind = "secondary",
  disabled = false,
}: {
  title: string;
  onPress: () => void;
  kind?: "primary" | "secondary" | "danger";
  disabled?: boolean;
}) {
  const { colors } = usePreferences();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: kind === "primary" ? colors.accent : colors.panel,
          borderColor: kind === "primary" ? colors.accent : colors.border,
          opacity: disabled ? 0.45 : pressed ? 0.72 : 1,
        },
      ]}
    >
      <Text
        style={{
          color:
            kind === "primary"
              ? "#252400"
              : kind === "danger"
                ? colors.danger
                : colors.ink,
          fontWeight: "700",
        }}
      >
        {title}
      </Text>
    </Pressable>
  );
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  const { colors } = usePreferences();
  return (
    <View style={{ gap: 5 }}>
      <Label size="subtle">{label}</Label>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.muted}
        {...props}
        style={[
          styles.field,
          {
            color: colors.ink,
            borderColor: colors.border,
            backgroundColor: colors.background,
          },
        ]}
      />
    </View>
  );
}

export function Choice({
  label,
  checked,
  onChange,
  role = "checkbox",
  disabled = false,
}: {
  label: string;
  checked: boolean;
  role?: "radio" | "checkbox";
  disabled?: boolean;
  onChange: () => void;
}) {
  const { colors } = usePreferences();
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityState={{ checked, disabled }}
      disabled={disabled}
      onPress={onChange}
      style={styles.choice}
    >
      <View
        style={[
          styles.mark,
          {
            backgroundColor: checked ? colors.accent : colors.panel,
            borderRadius: role === "radio" ? 12 : 5,
            borderColor: checked ? colors.accent : colors.border,
          },
        ]}
      >
        <Text style={{ color: "#252400", fontWeight: "700" }}>
          {checked ? "✓" : ""}
        </Text>
      </View>
      <Text style={{ color: colors.ink, flex: 1 }}>{label}</Text>
    </Pressable>
  );
}

export function Loading() {
  const { t } = useTranslation();
  const { colors } = usePreferences();
  return (
    <ActivityIndicator
      accessibilityLabel={t("loading")}
      color={colors.active}
      style={{ margin: 20 }}
    />
  );
}

export function Failure({
  error,
  retry,
}: {
  error: unknown;
  retry?: () => void;
}) {
  const { t } = useTranslation();
  const { colors } = usePreferences();
  if (!error) return null;
  return (
    <Panel>
      <Text
        accessibilityRole="alert"
        style={{ color: colors.danger, fontWeight: "600" }}
      >
        {errorMessage(error, t)}
      </Text>
      {retry && <Button title={t("retry")} onPress={retry} />}
    </Panel>
  );
}

export function Settings() {
  const { i18n, t } = useTranslation();
  const { colors, dark, setDark, setLanguage } = usePreferences();
  return (
    <View style={styles.row}>
      <Button
        title="HR"
        kind={i18n.language === "hr" ? "primary" : "secondary"}
        onPress={() => setLanguage("hr")}
      />
      <Button
        title="EN"
        kind={i18n.language === "en" ? "primary" : "secondary"}
        onPress={() => setLanguage("en")}
      />
      <View style={styles.row}>
        <Label size="subtle">{t("darkMode")}</Label>
        <Switch
          accessibilityLabel={t("darkMode")}
          value={dark}
          onValueChange={setDark}
          trackColor={{ true: colors.active }}
        />
      </View>
    </View>
  );
}

export const styles = StyleSheet.create({
  screen: {
    padding: 16,
    paddingBottom: 28,
    gap: 14,
    width: "100%",
    maxWidth: 820,
    alignSelf: "center",
  },
  panel: { borderRadius: 16, borderWidth: 1, padding: 15, gap: 10 },
  row: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 8 },
  title: { fontSize: 29, fontWeight: "800", letterSpacing: -0.8 },
  section: { fontSize: 18, fontWeight: "700" },
  body: { fontSize: 15, lineHeight: 21 },
  subtle: { fontSize: 13, lineHeight: 18 },
  button: {
    borderRadius: 9,
    borderWidth: 1,
    paddingHorizontal: 13,
    paddingVertical: 10,
    minHeight: 42,
    alignItems: "center",
    justifyContent: "center",
  },
  field: {
    borderRadius: 9,
    borderWidth: 1,
    minHeight: 45,
    paddingHorizontal: 12,
    fontSize: 16,
  },
  choice: { flexDirection: "row", alignItems: "center", gap: 9, minHeight: 44 },
  mark: {
    width: 22,
    height: 22,
    borderWidth: 1,
    borderRadius: 5,
    alignItems: "center",
    justifyContent: "center",
  },
});
