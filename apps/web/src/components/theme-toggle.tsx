import { useDarkTheme } from "@/hooks/use-dark-theme";
import { setDarkTheme } from "@/utils/theme";
import { Switch } from "antd";
import { useTranslation } from "react-i18next";

export function ThemeToggle() {
  const { t } = useTranslation();
  const dark = useDarkTheme();

  return (
    <label className="flex items-center gap-2 whitespace-nowrap">
      <Switch
        size="small"
        checked={dark}
        onChange={setDarkTheme}
        aria-label={t("darkMode")}
      />
      <span>{t("darkMode")}</span>
    </label>
  );
}
