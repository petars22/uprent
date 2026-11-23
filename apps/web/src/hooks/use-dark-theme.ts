import { isDark, subscribe } from "@/utils/theme";
import { useSyncExternalStore } from "react";

export function useDarkTheme() {
  return useSyncExternalStore(subscribe, isDark);
}
