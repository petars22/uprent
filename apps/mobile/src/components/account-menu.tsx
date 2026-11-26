import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Modal, Pressable, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { sessionQuery, signOut } from "@/lib/api";
import { usePreferences } from "@/lib/preferences";
import { clearPrivateCache } from "@/lib/query";
import { NavigationIcon } from "./navigation-icon";
import { Button, Label, Panel, Settings, styles } from "./ui";

export function AccountMenu() {
  const { t } = useTranslation();
  const { colors } = usePreferences();
  const client = useQueryClient();
  const session = useQuery(sessionQuery);
  const [open, setOpen] = useState(false);
  const logout = useMutation({
    mutationFn: signOut,
    onSettled() {
      setOpen(false);
      client.setQueryData(sessionQuery.queryKey, null);
      clearPrivateCache();
    },
  });
  const close = () => setOpen(false);

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("mobile.accountMenu")}
        accessibilityState={{ expanded: open }}
        style={menuStyles.trigger}
        onPress={() => setOpen(true)}
      >
        <NavigationIcon name="account" color={colors.ink} />
      </Pressable>
      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={close}
        statusBarTranslucent
        navigationBarTranslucent
      >
        <SafeAreaView
          style={menuStyles.overlay}
          edges={["top", "right", "left"]}
        >
          <Pressable
            accessible={false}
            style={StyleSheet.absoluteFill}
            onPress={close}
          />
          <View accessibilityViewIsModal style={menuStyles.menu}>
            <Panel>
              <Label size="section">{t("mobile.accountMenu")}</Label>
              <Label size="subtle">{session.data?.username}</Label>
              <Label size="subtle">{t("language")}</Label>
              <Settings />
              <View style={styles.row}>
                <Button
                  title={t("signOut")}
                  kind="danger"
                  disabled={logout.isPending}
                  onPress={() => logout.mutate()}
                />
                <Button title={t("mobile.closeMenu")} onPress={close} />
              </View>
            </Panel>
          </View>
        </SafeAreaView>
      </Modal>
    </>
  );
}

const menuStyles = StyleSheet.create({
  trigger: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.32)" },
  menu: {
    width: "100%",
    maxWidth: 360,
    alignSelf: "flex-end",
    paddingHorizontal: 12,
    marginTop: 48,
  },
});
