import * as SecureStore from "expo-secure-store";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useColorScheme } from "react-native";
import i18n from "./i18n";

function palette(dark: boolean) {
  return {
    background: dark ? "#151514" : "#f4f3ed",
    panel: dark ? "#222220" : "#ffffff",
    ink: dark ? "#f9f8f3" : "#242421",
    muted: dark ? "#b9b7ab" : "#5d5b52",
    border: dark ? "#41413a" : "#dedcd2",
    accent: "#fff200",
    active: dark ? "#fff200" : "#776a00",
    danger: dark ? "#ffb4ac" : "#a32920",
  };
}

const Preferences = createContext<{
  dark: boolean;
  colors: ReturnType<typeof palette>;
  setDark: (dark: boolean) => void;
  setLanguage: (language: "hr" | "en") => void;
} | null>(null);

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const systemDark = useColorScheme() === "dark";
  const [override, setOverride] = useState<boolean | null>(null);

  useEffect(() => {
    let disposed = false;
    void Promise.all([
      SecureStore.getItemAsync("uprent-mobile-theme"),
      SecureStore.getItemAsync("uprent-mobile-language"),
    ])
      .then(([theme, language]) => {
        if (disposed) return;
        if (theme) setOverride(theme === "dark");
        if (language === "en" || language === "hr")
          void i18n.changeLanguage(language);
      })
      .catch(() => undefined);
    return () => {
      disposed = true;
    };
  }, []);

  const dark = override ?? systemDark;
  return (
    <Preferences.Provider
      value={{
        dark,
        colors: palette(dark),
        setDark(next) {
          setOverride(next);
          void SecureStore.setItemAsync(
            "uprent-mobile-theme",
            next ? "dark" : "light",
          ).catch(() => undefined);
        },
        setLanguage(language) {
          void i18n.changeLanguage(language);
          void SecureStore.setItemAsync(
            "uprent-mobile-language",
            language,
          ).catch(() => undefined);
        },
      }}
    >
      {children}
    </Preferences.Provider>
  );
}

export function usePreferences() {
  const preferences = useContext(Preferences);
  if (!preferences) throw new Error("PreferencesProvider is required");
  return preferences;
}
