const storageKey = "uprent-theme";

const themeEvent = "uprent-theme-change";

export function subscribe(listener: () => void) {
  window.addEventListener(themeEvent, listener);
  return () => window.removeEventListener(themeEvent, listener);
}

export function isDark() {
  return document.documentElement.classList.contains("dark");
}

export function initializeTheme() {
  let dark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved === "light" || saved === "dark") dark = saved === "dark";
  } catch {
    // Browser privacy settings can disable access to local storage.
  }
  document.documentElement.classList.toggle("dark", dark);
}

export function setDarkTheme(nextDark: boolean) {
  document.documentElement.classList.toggle("dark", nextDark);
  window.dispatchEvent(new Event(themeEvent));
  try {
    localStorage.setItem(storageKey, nextDark ? "dark" : "light");
  } catch {
    // The selected theme still applies for this page.
  }
}
