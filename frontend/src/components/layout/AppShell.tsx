import React, { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bot,
  Building2,
  FileSpreadsheet,
  Globe,
  LogOut,
  Menu,
  Moon,
  Search,
  Shield,
  Sliders,
  Sun,
  TrendingUp,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { type RoleCode, useAuth } from "@/lib/auth-context";
import { useCompany } from "@/lib/company-context";
import { useI18n } from "@/lib/i18n";
import { useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

interface NavItem {
  to: string;
  labelKey: string;
  icon: React.ComponentType<{ className?: string }>;
  adminOnly?: boolean;
}

const NAV_GROUPS: Array<{ titleKey: string; items: NavItem[] }> = [
  {
    titleKey: "common.nav.overview",
    items: [
      { to: "/dashboard", labelKey: "common.nav.dashboard", icon: BarChart3 },
      { to: "/competitors", labelKey: "common.nav.competitors", icon: Activity },
      { to: "/anomalies", labelKey: "common.nav.anomalies", icon: AlertTriangle },
    ],
  },
  {
    titleKey: "common.nav.intelligence",
    items: [
      { to: "/forecasts", labelKey: "common.nav.forecasts", icon: TrendingUp },
      { to: "/scenarios", labelKey: "common.nav.scenarios", icon: Sliders },
      { to: "/advisor", labelKey: "common.nav.advisor", icon: Bot },
      { to: "/reports", labelKey: "common.nav.reports", icon: FileSpreadsheet },
    ],
  },
  {
    titleKey: "common.nav.governance",
    items: [
      { to: "/search", labelKey: "common.nav.search", icon: Search },
      { to: "/admin", labelKey: "common.nav.admin", icon: Shield, adminOnly: true },
    ],
  },
];

export function AppShell() {
  const { user, demoLoginEnabled, refreshLoginConfig, logout, demoLogin, updatePreferredLocale } = useAuth();
  const { companies, selectedCompanyId, setSelectedCompanyId } = useCompany();
  const { locale, t } = useI18n();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  const [quickQuery, setQuickQuery] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [mobileMenuOpen]);

  const handleQuickSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickQuery.trim();
    setMobileMenuOpen(false);
    navigate(trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : "/search");
  };

  const handleRoleSwitch = async (nextRole: RoleCode) => {
    try {
      await demoLogin(nextRole);
      setMobileMenuOpen(false);
      if (nextRole !== "admin" && window.location.pathname.startsWith("/admin")) {
        navigate("/dashboard");
      }
    } catch {
      void refreshLoginConfig();
    }
  };

  const handleLogout = () => {
    setMobileMenuOpen(false);
    logout();
  };

  const roleSelectTone =
    user?.role_code === "admin"
      ? "border-destructive/35 bg-destructive/10 text-destructive dark:border-destructive/50 dark:bg-destructive/20 dark:text-red-300"
      : user?.role_code === "analyst"
        ? "border-amber-500/35 bg-amber-500/10 text-amber-800 dark:border-amber-400/40 dark:bg-amber-500/15 dark:text-amber-300"
        : "border-primary/30 bg-primary/10 text-primary";

  const roleLabel = user ? t(`common.roles.${user.role_code}`) : "";

  const renderNavGroups = (onItemClick?: () => void) =>
    NAV_GROUPS.map((group) => {
      const visibleItems = group.items.filter((item) => !item.adminOnly || user?.role_code === "admin");
      if (visibleItems.length === 0) return null;
      return (
        <div key={group.titleKey} className="space-y-1">
          <div className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            {t(group.titleKey)}
          </div>
          {visibleItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={onItemClick}
                className={({ isActive }) =>
                  cn(
                    "flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-colors",
                    isActive
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:bg-accent hover:text-foreground"
                  )
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{t(item.labelKey)}</span>
              </NavLink>
            );
          })}
        </div>
      );
    });

  return (
    <div className="flex min-h-dvh bg-background text-foreground">
      <aside className="hidden w-64 shrink-0 flex-col border-r bg-card lg:sticky lg:top-0 lg:flex lg:h-dvh">
        <div className="flex h-16 items-center gap-2.5 border-b px-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground font-bold">
            S
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-bold tracking-tight">{t("common.app.name")}</div>
            <div className="truncate text-[11px] text-muted-foreground">{t("common.app.offlineReady")}</div>
          </div>
        </div>

        <nav aria-label={t("common.topbar.navigation")} className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
          {renderNavGroups()}
        </nav>
      </aside>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-background/80 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div
            id="mobile-nav-drawer"
            role="dialog"
            aria-modal="true"
            aria-label={t("common.topbar.navigation")}
            className="relative z-50 flex h-dvh w-72 max-w-[85vw] flex-col border-r bg-card shadow-xl"
          >
            <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b px-4 sm:h-16">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground font-bold">
                  S
                </div>
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold tracking-tight">{t("common.app.name")}</div>
                  <div className="truncate text-[11px] text-muted-foreground">{t("common.app.offlineReady")}</div>
                </div>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="h-9 w-9 shrink-0"
                onClick={() => setMobileMenuOpen(false)}
                aria-label={t("common.topbar.closeMenu")}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            <form onSubmit={handleQuickSearch} className="shrink-0 border-b px-3 py-3">
              <div className="relative w-full">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  value={quickQuery}
                  onChange={(e) => setQuickQuery(e.target.value)}
                  placeholder={t("common.topbar.searchPlaceholder")}
                  aria-label={t("common.nav.search")}
                  className="pl-8"
                />
              </div>
            </form>

            <nav aria-label={t("common.topbar.navigation")} className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
              {renderNavGroups(() => setMobileMenuOpen(false))}
            </nav>

            {user && (
              <div className="shrink-0 border-t px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                <div className="truncate text-xs font-semibold text-foreground">{user.full_name}</div>
                <div className="truncate text-[11px] text-muted-foreground">{user.email}</div>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 border-b bg-card/90 px-2.5 py-2 backdrop-blur sm:px-4 sm:py-0 lg:px-6">
          <div className="flex flex-wrap items-center justify-between gap-x-1.5 gap-y-2 sm:h-16 sm:flex-nowrap sm:gap-2.5 lg:gap-3">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <Button
                variant="outline"
                size="icon"
                className="h-9 w-9 shrink-0 lg:hidden"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                aria-label={mobileMenuOpen ? t("common.topbar.closeMenu") : t("common.topbar.openMenu")}
                aria-expanded={mobileMenuOpen}
                aria-controls="mobile-nav-drawer"
              >
                {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
              </Button>

              <Link
                to="/dashboard"
                aria-label={t("common.app.name")}
                className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-xs font-bold text-primary-foreground min-[380px]:flex sm:hidden"
              >
                S
              </Link>
            </div>

            <div className="order-last flex w-full min-w-0 items-center gap-2 sm:order-none sm:w-auto sm:flex-1 sm:gap-2.5">
              <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:flex-initial sm:gap-2">
                <Building2 className="h-4 w-4 shrink-0 text-muted-foreground" />
                <select
                  aria-label={t("common.topbar.companyLabel")}
                  value={selectedCompanyId ?? ""}
                  onChange={(e) => setSelectedCompanyId(Number(e.target.value))}
                  className="h-9 w-full min-w-0 rounded-md border border-input bg-background px-2 text-base font-medium sm:w-auto sm:max-w-[190px] sm:px-2.5 sm:text-sm md:max-w-[220px]"
                >
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.ticker})
                    </option>
                  ))}
                </select>
              </div>

              <Link
                to="/search"
                aria-label={t("common.nav.search")}
                title={t("common.nav.search")}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-input bg-background text-muted-foreground transition-colors hover:bg-accent hover:text-foreground sm:hidden md:inline-flex xl:hidden"
              >
                <Search className="h-4 w-4" />
              </Link>

              <form onSubmit={handleQuickSearch} className="hidden min-w-0 max-w-xs flex-1 xl:flex">
                <div className="relative w-full">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    value={quickQuery}
                    onChange={(e) => setQuickQuery(e.target.value)}
                    placeholder={t("common.topbar.searchPlaceholder")}
                    className="pl-8"
                  />
                </div>
              </form>
            </div>

            <div className="flex shrink-0 items-center gap-1 sm:gap-1.5 md:gap-2">
              {user && (
                <div
                  className="flex items-center gap-2 rounded-md border bg-background px-1.5 py-0.5 sm:px-2 sm:py-1"
                  title={`${t("common.topbar.signedInAs", { name: user.full_name, role: roleLabel })} · ${user.email}`}
                >
                  <span className="hidden max-w-[115px] truncate text-xs font-semibold xl:inline">
                    {user.full_name}
                  </span>
                  {demoLoginEnabled ? (
                    <select
                      aria-label={t("common.topbar.switchRole")}
                      value={user.role_code}
                      onChange={(e) => void handleRoleSwitch(e.target.value as RoleCode)}
                      className={cn(
                        "h-7 max-w-[92px] truncate rounded border px-1.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring min-[375px]:max-w-[116px] sm:max-w-none sm:px-2",
                        roleSelectTone
                      )}
                    >
                      <option value="executive">{t("common.roles.executive")}</option>
                      <option value="analyst">{t("common.roles.analyst")}</option>
                      <option value="admin">{t("common.roles.admin")}</option>
                    </select>
                  ) : (
                    <span
                      className={cn(
                        "inline-flex h-7 max-w-[116px] items-center truncate rounded border px-2 text-xs font-semibold sm:max-w-none",
                        roleSelectTone
                      )}
                    >
                      {roleLabel}
                    </span>
                  )}
                </div>
              )}

              <div className="inline-flex items-center rounded-md border bg-background p-0.5">
                <Globe className="mx-1 hidden h-3.5 w-3.5 text-muted-foreground md:mx-1.5 md:block" />
                <button
                  type="button"
                  onClick={() => void updatePreferredLocale("en")}
                  className={cn(
                    "rounded px-1.5 py-1 text-xs font-semibold transition-colors sm:px-2",
                    locale === "en" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  EN
                </button>
                <button
                  type="button"
                  onClick={() => void updatePreferredLocale("ru")}
                  className={cn(
                    "rounded px-1.5 py-1 text-xs font-semibold transition-colors sm:px-2",
                    locale === "ru" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  RU
                </button>
              </div>

              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-8 w-8 shrink-0 sm:h-9 sm:w-9"
                onClick={toggleTheme}
                title={t("common.topbar.switchTheme")}
                aria-label={t("common.topbar.switchTheme")}
              >
                {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </Button>

              <Button
                variant="outline"
                size="sm"
                className="h-8 w-8 shrink-0 gap-1.5 px-0 sm:h-9 sm:w-auto sm:px-2.5 hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive"
                onClick={handleLogout}
                title={t("common.topbar.logout")}
                aria-label={t("common.topbar.logout")}
              >
                <LogOut className="h-4 w-4 shrink-0" />
                <span className="hidden sm:inline">{t("common.topbar.logout")}</span>
              </Button>
            </div>
          </div>
        </header>

        <main className="flex-1 px-3 py-4 sm:p-4 lg:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
