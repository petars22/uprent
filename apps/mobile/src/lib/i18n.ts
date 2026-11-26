import en from "@up-rent/shared/locales/en.json";
import hr from "@up-rent/shared/locales/hr.json";
import i18n from "i18next";
import { initReactI18next } from "react-i18next";

export const mobileLabels = {
  en: {
    mapUnavailable:
      "The Google map could not load. Check the connection to the planning server and try again.",
    navigation: "Settings",
    allSelected: "Select all",
    apiAddress:
      "Set EXPO_PUBLIC_API_URL to the HTTPS API URL, or a private HTTP address ending in /api for local development.",
    startDate: "Start date",
    startClock: "Start time",
    customStart: "Choose date and time",
    preview: "Optimization preview",
    expectCompletion: "Expected completion",
    confirmDelete: "Delete this item?",
    deleteFailed: "Could not delete",
    deleteDepotBlocked:
      "This location is the depot. Set another location as the depot before deleting it.",
    planDeleted: "Optimization deleted.",
    accountMenu: "Account and settings",
    closeMenu: "Close menu",
    missingData: "No records available.",
    locationDistances: "Distances from this location",
    resetView: "Reset map",
    mapLeft: "Pan left",
    mapRight: "Pan right",
    mapUp: "Pan up",
    mapDown: "Pan down",
    mapZoomIn: "Zoom in",
    mapZoomOut: "Zoom out",
  },
  hr: {
    mapUnavailable:
      "Google karta se nije učitala. Provjerite vezu s poslužiteljem planera i pokušajte ponovno.",
    navigation: "Postavke",
    allSelected: "Odaberi sve",
    apiAddress:
      "Postavi EXPO_PUBLIC_API_URL na HTTPS adresu API-ja ili na privatnu HTTP adresu sa završetkom /api za lokalni razvoj.",
    startDate: "Datum polaska",
    startClock: "Vrijeme polaska",
    customStart: "Odaberi datum i vrijeme",
    preview: "Pregled optimizacije",
    expectCompletion: "Očekivani završetak",
    confirmDelete: "Obrisati ovaj zapis?",
    deleteFailed: "Brisanje nije uspjelo",
    deleteDepotBlocked:
      "Ova je lokacija baza. Prije brisanja označite drugu lokaciju kao bazu.",
    planDeleted: "Optimizacija je obrisana.",
    accountMenu: "Račun i postavke",
    closeMenu: "Zatvori izbornik",
    missingData: "Nema dostupnih zapisa.",
    locationDistances: "Udaljenosti od ove lokacije",
    resetView: "Početni prikaz",
    mapLeft: "Pomakni ulijevo",
    mapRight: "Pomakni udesno",
    mapUp: "Pomakni prema gore",
    mapDown: "Pomakni prema dolje",
    mapZoomIn: "Povećaj prikaz",
    mapZoomOut: "Smanji prikaz",
  },
};

void i18n.use(initReactI18next).init({
  resources: {
    en: { translation: { ...en, mobile: mobileLabels.en } },
    hr: { translation: { ...hr, mobile: mobileLabels.hr } },
  },
  lng: "hr",
  fallbackLng: "hr",
  supportedLngs: ["hr", "en"],
  initAsync: false,
  interpolation: { escapeValue: false },
});

export default i18n;
