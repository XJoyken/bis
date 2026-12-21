import React, { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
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

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { type RoleCode, useAuth } from "@/lib/auth-context";
import { useCompany } from "@/lib/company-context";
import { useI18n } from "@/lib/i18n";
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
  const { user, logout, demoLogin, updatePreferredLocale } = useAuth();
  const { companies, selectedCompanyId, setSelectedCompanyId } = useCompany();
  const { locale, t } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();

  const [quickQuery, setQuickQuery] = useState("");
  const [darkMode, setDarkMode] = useState<boolean>(() => localStorage.getItem("stratos_theme") === "dark");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
    localStorage.setItem("stratos_theme", darkMode ? "dark" : "light");
  }, [darkMode]);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileMenuOpen]);

  const handleQuickSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickQuery.trim();
    setMobileMenuOpen(false);
    navigate(trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : "/search");
  };

  const handleRoleSwitch = async (nextRole: RoleCode) => {
    await demoLogin(nextRole);
    setMobileMenuOpen(false);
    if (nextRole !== "admin" && window.location.pathname.startsWith("/admin")) {
      navigate("/dashboard");
    }
  };

  const handleLogout = () => {
    setMobileMenuOpen(false);
    logout();
  };

  const roleBadgeVariant =
    user?.role_code === "admin" ? "destructive" : user?.role_code === "analyst" ? "warning" : "default";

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
    <div className="flex min-h-screen bg-background text-foreground">
      <aside className="hidden w-64 shrink-0 flex-col border-r bg-card md:flex">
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

        <div className="space-y-2.5 border-t p-3">
          <div className="space-y-1 px-1">
            <div className="break-words text-xs font-semibold leading-snug">{user?.full_name}</div>
            {user && (
              <div>
                <Badge variant={roleBadgeVariant}>{roleLabel}</Badge>
              </div>
            )}
            <div className="truncate text-[11px] text-muted-foreground">{user?.email}</div>
          </div>
          <div className="space-y-2">
            <select
              aria-label={t("common.topbar.switchRole")}
              value={user?.role_code ?? "executive"}
              onChange={(e) => void handleRoleSwitch(e.target.value as RoleCode)}
              className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs"
            >
              <option value="executive">{t("common.roles.executive")}</option>
              <option value="analyst">{t("common.roles.analyst")}</option>
              <option value="admin">{t("common.roles.admin")}</option>
            </select>
            <Button
              variant="outline"
              size="sm"
              className="w-full justify-center gap-1.5 hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive"
              onClick={handleLogout}
            >
              <LogOut className="h-3.5 w-3.5 shrink-0" />
              <span>{t("common.topbar.logout")}</span>
            </Button>
          </div>
        </div>
      </aside>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 flex md:hidden">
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
            className="relative z-50 flex w-72 max-w-[85vw] flex-col border-r bg-card shadow-xl"
          >
            <div className="flex h-16 items-center justify-between gap-2 border-b px-4">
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
                className="h-8 w-8 shrink-0"
                onClick={() => setMobileMenuOpen(false)}
                aria-label={t("common.topbar.closeMenu")}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            <nav aria-label={t("common.topbar.navigation")} className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
              {renderNavGroups(() => setMobileMenuOpen(false))}
            </nav>

            <div className="space-y-2.5 border-t p-3">
              <div className="space-y-1 px-1">
                <div className="break-words text-xs font-semibold leading-snug">{user?.full_name}</div>
                {user && (
                  <div>
                    <Badge variant={roleBadgeVariant}>{roleLabel}</Badge>
                  </div>
                )}
                <div className="truncate text-[11px] text-muted-foreground">{user?.email}</div>
              </div>
              <div className="space-y-2">
                <select
                  aria-label={t("common.topbar.switchRole")}
                  value={user?.role_code ?? "executive"}
                  onChange={(e) => void handleRoleSwitch(e.target.value as RoleCode)}
                  className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs"
                >
                  <option value="executive">{t("common.roles.executive")}</option>
                  <option value="analyst">{t("common.roles.analyst")}</option>
                  <option value="admin">{t("common.roles.admin")}</option>
                </select>
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full justify-center gap-1.5 hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive"
                  onClick={handleLogout}
                >
                  <LogOut className="h-3.5 w-3.5 shrink-0" />
                  <span>{t("common.topbar.logout")}</span>
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-2 border-b bg-card/90 px-3 backdrop-blur sm:gap-3 sm:px-4 md:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
            <Button
              variant="outline"
              size="icon"
              className="h-9 w-9 shrink-0 md:hidden"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? t("common.topbar.closeMenu") : t("common.topbar.openMenu")}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-drawer"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </Button>

            <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
              <Building2 className="hidden h-4 w-4 shrink-0 text-muted-foreground sm:block" />
              <select
                aria-label={t("common.topbar.companyLabel")}
                value={selectedCompanyId ?? ""}
                onChange={(e) => setSelectedCompanyId(Number(e.target.value))}
                className="h-9 min-w-0 max-w-[130px] rounded-md border border-input bg-background px-2 text-xs font-medium sm:max-w-[200px] sm:px-2.5 sm:text-sm xl:max-w-[210px]"
              >
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.ticker})
                  </option>
                ))}
              </select>
            </div>

            <form onSubmit={handleQuickSearch} className="hidden min-w-0 max-w-md flex-1 lg:flex">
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

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {user && (
              <div
                className="hidden items-center gap-2 rounded-md border bg-background px-2.5 py-1 xl:flex"
                title={t("common.topbar.signedInAs", { name: user.full_name, role: roleLabel })}
                aria-label={t("common.topbar.signedInAs", { name: user.full_name, role: roleLabel })}
              >
                <span className="max-w-[125px] truncate text-xs font-medium">{user.full_name}</span>
                <Badge variant={roleBadgeVariant}>{roleLabel}</Badge>
              </div>
            )}

            <div className="inline-flex items-center rounded-md border bg-background p-0.5">
              <Globe className="mx-1 hidden h-3.5 w-3.5 text-muted-foreground sm:mx-1.5 sm:block" />
              <button
                type="button"
                onClick={() => void updatePreferredLocale("en")}
                className={cn(
                  "rounded px-2 py-1 text-xs font-semibold transition-colors",
                  locale === "en" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                )}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => void updatePreferredLocale("ru")}
                className={cn(
                  "rounded px-2 py-1 text-xs font-semibold transition-colors",
                  locale === "ru" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                )}
              >
                RU
              </button>
            </div>

            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8 shrink-0 sm:h-9 sm:w-9"
              onClick={() => setDarkMode((prev) => !prev)}
              title={t("common.topbar.switchTheme")}
              aria-label={t("common.topbar.switchTheme")}
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>

            <Button
              variant="outline"
              size="sm"
              className="shrink-0 gap-1.5 px-2.5 hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive"
              onClick={handleLogout}
              title={t("common.topbar.logout")}
            >
              <LogOut className="h-4 w-4 shrink-0" />
              <span>{t("common.topbar.logout")}</span>
            </Button>
          </div>
        </header>

        <main className="flex-1 p-4 md:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
