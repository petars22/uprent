import { Tabs } from "expo-router";
import { useTranslation } from "react-i18next";
import { usePreferences } from "@/lib/preferences";
import { AccountMenu } from "@/components/account-menu";
import { NavigationIcon } from "@/components/navigation-icon";

export default function MainTabs() {
  const { t } = useTranslation();
  const { colors } = usePreferences();
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.panel },
        headerTintColor: colors.ink,
        headerRight: () => <AccountMenu />,
        tabBarStyle: {
          backgroundColor: colors.panel,
          borderTopColor: colors.border,
        },
        tabBarActiveTintColor: colors.active,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontWeight: "700", fontSize: 12 },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t("overview"),
          tabBarIcon: ({ color, size }) => (
            <NavigationIcon
              name="overview"
              color={color ?? colors.muted}
              size={size}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="planner"
        options={{
          title: t("planner"),
          tabBarIcon: ({ color, size }) => (
            <NavigationIcon
              name="planner"
              color={color ?? colors.muted}
              size={size}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: t("history"),
          tabBarIcon: ({ color, size }) => (
            <NavigationIcon
              name="history"
              color={color ?? colors.muted}
              size={size}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="analytics"
        options={{
          title: t("analytics"),
          tabBarIcon: ({ color, size }) => (
            <NavigationIcon
              name="analytics"
              color={color ?? colors.muted}
              size={size}
            />
          ),
        }}
      />
    </Tabs>
  );
}
