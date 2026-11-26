import "@/lib/i18n";
import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useTranslation } from "react-i18next";
import { Failure, Loading, Screen } from "@/components/ui";
import { sessionQuery } from "@/lib/api";
import { PreferencesProvider, usePreferences } from "@/lib/preferences";
import { queryClient } from "@/lib/query";
import { AccountMenu } from "@/components/account-menu";

function Navigator() {
  const { t } = useTranslation();
  const { colors, dark } = usePreferences();
  const session = useQuery(sessionQuery);
  if (session.isPending)
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  if (session.isError)
    return (
      <Screen>
        <Failure error={session.error} retry={() => void session.refetch()} />
      </Screen>
    );

  return (
    <>
      <StatusBar style={dark ? "light" : "dark"} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.panel },
          headerTintColor: colors.ink,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Protected guard={!session.data}>
          <Stack.Screen name="sign-in" options={{ title: "UP RENT" }} />
        </Stack.Protected>
        <Stack.Protected guard={Boolean(session.data)}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen
            name="result"
            options={{
              title: t("results"),
              headerRight: () => <AccountMenu />,
            }}
          />
        </Stack.Protected>
      </Stack>
    </>
  );
}

export default function Layout() {
  return (
    <PreferencesProvider>
      <QueryClientProvider client={queryClient}>
        <Navigator />
      </QueryClientProvider>
    </PreferencesProvider>
  );
}
