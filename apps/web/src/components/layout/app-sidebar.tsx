import uprentLogo from "@/assets/uprent-logo.png";
import { navigation } from "@/routes/navigation";
import { paths } from "@/routes/paths";
import { cn } from "@/utils/class-names";
import { Button, Grid, Layout, Menu, Tooltip } from "antd";
import { ClipboardList, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";

const sidebarStorageKey = "uprent-sidebar-collapsed";

export function AppSidebar({ selectedKey }: { selectedKey: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { md: desktop, xl: wideDesktop } = Grid.useBreakpoint();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem(sidebarStorageKey) === "true";
    } catch {
      return false;
    }
  });
  const sidebarToggleLabel = sidebarCollapsed
    ? t("expandSidebar")
    : t("collapseSidebar");

  function toggleSidebar() {
    const next = !sidebarCollapsed;
    setSidebarCollapsed(next);
    try {
      localStorage.setItem(sidebarStorageKey, String(next));
    } catch {
      // Keep the current layout when local storage is unavailable.
    }
  }

  return (
    <Layout.Sider
      collapsible={desktop}
      collapsed={Boolean(desktop && sidebarCollapsed)}
      width={desktop ? (wideDesktop ? 242 : 218) : "100%"}
      collapsedWidth={72}
      trigger={null}
      className="border-t-4 border-primary bg-sidebar-panel! text-white md:sticky! md:top-0 md:h-dvh md:overflow-x-clip motion-reduce:transition-none!"
      classNames={{ body: "md:flex md:flex-col" }}
    >
      <div
        className={cn(
          "flex items-center gap-2 px-4 py-4 md:py-6",
          sidebarCollapsed
            ? "md:justify-center md:px-2"
            : "justify-between md:px-3 xl:px-5",
        )}
      >
        <Link
          to={paths.overview}
          className="flex flex-col gap-1 rounded-lg"
          aria-label={`UP RENT · ${t("overview")}`}
          title={sidebarCollapsed ? `UP RENT · ${t("overview")}` : undefined}
        >
          <img
            src={uprentLogo}
            alt=""
            width={208}
            height={63}
            className={cn("h-auto w-36", sidebarCollapsed && "md:w-14")}
          />
          <span className={sidebarCollapsed ? "md:sr-only" : undefined}>
            <span className="block text-xs leading-tight whitespace-nowrap text-slate-300">
              {t("appName")}
            </span>
          </span>
        </Link>
      </div>
      <nav id="glavna-navigacija" aria-label={t("mainNavigation")}>
        <Menu
          theme="dark"
          mode={desktop ? "inline" : "horizontal"}
          selectedKeys={[selectedKey]}
          items={navigation.map(({ key, titleKey, to, icon: Icon }) => ({
            key,
            title: t(titleKey),
            icon: <Icon size={16} aria-hidden />,
            label: (
              <Link
                to={to}
                aria-current={selectedKey === key ? "page" : undefined}
              >
                {t(titleKey)}
              </Link>
            ),
          }))}
          onClick={({ key, domEvent }) => {
            if (
              domEvent.target instanceof Element &&
              domEvent.target.closest("a")
            )
              return;
            const item = navigation.find((entry) => entry.key === key);
            if (item) void navigate(item.to);
          }}
        />
      </nav>
      <div
        className={cn(
          "mt-auto hidden pb-6 md:block",
          sidebarCollapsed ? "px-3" : "px-5",
        )}
      >
        <div
          className={cn(
            "flex items-center gap-2 border-t border-white/15 pt-4 text-sm text-slate-300",
            sidebarCollapsed ? "justify-center" : "justify-between",
          )}
        >
          {!sidebarCollapsed && (
            <span className="flex min-w-0 items-center gap-2">
              <ClipboardList className="size-4 shrink-0" aria-hidden />
              <span className="truncate">{t("machineTransport")}</span>
            </span>
          )}
          <Tooltip title={sidebarToggleLabel}>
            <Button
              type="text"
              size="small"
              className="shrink-0 text-slate-300!"
              aria-label={sidebarToggleLabel}
              aria-expanded={!sidebarCollapsed}
              aria-controls="glavna-navigacija"
              onClick={toggleSidebar}
              icon={
                sidebarCollapsed ? (
                  <PanelLeftOpen size={17} aria-hidden />
                ) : (
                  <PanelLeftClose size={17} aria-hidden />
                )
              }
            />
          </Tooltip>
        </div>
      </div>
    </Layout.Sider>
  );
}
