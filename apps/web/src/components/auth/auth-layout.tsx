import uprentLogo from "@/assets/uprent-logo.png";
import { LanguageToggle } from "@/components/language-toggle";
import { ThemeToggle } from "@/components/theme-toggle";
import { Card } from "antd";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

export function AuthLayout({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <main className="grid min-h-dvh place-items-center bg-background p-4 sm:p-8">
      <div className="w-full max-w-md space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 px-1">
          <div className="space-y-1">
            <div className="rounded-md bg-sidebar-panel px-3 py-2">
              <img
                src={uprentLogo}
                alt="UP RENT"
                width={208}
                height={63}
                className="h-auto w-32"
              />
            </div>
            <p className="text-sm text-muted-foreground">{t("appName")}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <LanguageToggle />
            <ThemeToggle />
          </div>
        </div>
        <Card title={<h1 className="text-2xl font-bold">{title}</h1>}>
          {children}
        </Card>
      </div>
    </main>
  );
}
