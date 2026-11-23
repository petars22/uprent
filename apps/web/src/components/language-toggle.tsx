import { changeLanguage, currentLanguage, type Language } from "@/locales/i18n";
import { Segmented } from "antd";
import { useTranslation } from "react-i18next";

export function LanguageToggle() {
  const { t } = useTranslation();
  return (
    <Segmented<Language>
      size="small"
      aria-label={t("language")}
      value={currentLanguage()}
      onChange={(language) => void changeLanguage(language)}
      options={[
        { value: "hr", label: <span lang="hr">Hrvatski</span> },
        { value: "en", label: <span lang="en">English</span> },
      ]}
    />
  );
}
