import { LanguageToggle } from "@/components/language-toggle";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "antd";
import { LogOut } from "lucide-react";
import { useTranslation } from "react-i18next";

export function AppHeader({
  title,
  wide,
  username,
  signingOut,
  onSignOut,
}: {
  title: string;
  wide: boolean;
  username: string;
  signingOut: boolean;
  onSignOut: () => void;
}) {
  const { t } = useTranslation();
  return (
    <header className="sticky top-0 z-10 border-b bg-card px-4 sm:px-7 lg:px-9">
      <div
        className={`mx-auto flex min-h-14 flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2 text-sm text-muted-foreground ${wide ? "max-w-[1728px]" : "max-w-[1430px]"}`}
      >
        <div>
          {t("logistics")}{" "}
          <span aria-hidden className="px-2.5 text-slate-400">
            /
          </span>
          <span className="font-semibold text-foreground">{title}</span>
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="max-w-36 truncate" title={username}>
            {username}
          </span>
          <LanguageToggle />
          <ThemeToggle />
          <Button
            type="text"
            size="small"
            loading={signingOut}
            icon={<LogOut size={16} aria-hidden />}
            onClick={onSignOut}
          >
            {t("signOut")}
          </Button>
        </div>
      </div>
    </header>
  );
}
