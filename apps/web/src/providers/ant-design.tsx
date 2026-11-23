import { useDarkTheme } from "@/hooks/use-dark-theme";
import { currentLanguage } from "@/locales/i18n";
import { App as AntApp, ConfigProvider, theme } from "antd";
import enGB from "antd/locale/en_GB";
import hrHR from "antd/locale/hr_HR";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

export function AntDesign({ children }: { children: ReactNode }) {
  useTranslation();
  const dark = useDarkTheme();
  const css = getComputedStyle(document.documentElement);
  const color = (name: string) =>
    css.getPropertyValue(`--color-${name}`).trim();

  return (
    <ConfigProvider
      locale={currentLanguage() === "en" ? enGB : hrHR}
      theme={{
        algorithm: dark ? theme.darkAlgorithm : theme.defaultAlgorithm,
        token: {
          colorPrimary: dark ? "#e7dc63" : "#807000",
          colorLink: color("emphasis"),
          colorText: color("foreground"),
          colorTextSecondary: color("muted-foreground"),
          colorBgBase: color("background"),
          colorBgContainer: color("card"),
          colorBgElevated: color("popover"),
          colorBorder: color("input"),
          colorBorderSecondary: color("border"),
          colorError: color("destructive"),
          borderRadius: 8,
          fontFamily: css.getPropertyValue("--font-sans").trim(),
        },
        components: {
          Button: {
            colorPrimary: color("primary"),
            colorPrimaryHover: "#eee800",
            colorPrimaryActive: "#d5ce00",
            primaryColor: color("primary-foreground"),
            dangerColor: dark ? "#262626" : "#fff",
          },
          Tooltip: {
            colorBgSpotlight: color("popover"),
            colorTextLightSolid: color("popover-foreground"),
          },
          Menu: {
            darkItemBg: color("sidebar-panel"),
            darkItemHoverBg: color("sidebar-active"),
            darkItemSelectedBg: color("sidebar-active"),
            darkItemSelectedColor: color("primary"),
            collapsedWidth: 72,
          },
        },
      }}
    >
      <AntApp>{children}</AntApp>
    </ConfigProvider>
  );
}
