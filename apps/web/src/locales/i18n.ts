import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import en from "@up-rent/shared/locales/en.json";
import hr from "@up-rent/shared/locales/hr.json";

export type Language = "hr" | "en";

const storageKey = "uprent-language";

function initialLanguage(): Language {
  try {
    return localStorage.getItem(storageKey) === "en" ? "en" : "hr";
  } catch {
    return "hr";
  }
}

void i18n.use(initReactI18next).init({
  resources: { hr: { translation: hr }, en: { translation: en } },
  lng: initialLanguage(),
  fallbackLng: "hr",
  supportedLngs: ["hr", "en"],
  initAsync: false,
  keySeparator: false,
  interpolation: { escapeValue: false },
});

export function currentLanguage(): Language {
  return i18n.resolvedLanguage === "en" ? "en" : "hr";
}

function updateDocument() {
  if (typeof document === "undefined") return;
  document.documentElement.lang = currentLanguage();
  document.title = `UP RENT · ${i18n.t("appName")}`;
  document
    .querySelector('meta[name="description"]')
    ?.setAttribute("content", i18n.t("description"));
}

i18n.on("languageChanged", updateDocument);
updateDocument();

export async function changeLanguage(language: Language) {
  await i18n.changeLanguage(language);
  try {
    localStorage.setItem(storageKey, language);
  } catch {
    // The selected language still applies for this page.
  }
}

export default i18n;
