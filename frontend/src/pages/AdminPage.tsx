import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Building2, ClipboardList, Shield, ShieldAlert, SlidersHorizontal, Users } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AuditResetTab } from "@/features/admin/components/AuditResetTab";
import { CompaniesTab } from "@/features/admin/components/CompaniesTab";
import { MacroThresholdsTab } from "@/features/admin/components/MacroThresholdsTab";
import { UsersTab } from "@/features/admin/components/UsersTab";
import { useAuth } from "@/lib/auth-context";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type AdminTabKey = "users" | "companies" | "macro" | "audit";

const ADMIN_TABS: Array<{
  key: AdminTabKey;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: "users", icon: Users },
  { key: "companies", icon: Building2 },
  { key: "macro", icon: SlidersHorizontal },
  { key: "audit", icon: ClipboardList },
];

export function AdminPage() {
  const { user } = useAuth();
  const { t } = useI18n();
  const [activeTab, setActiveTab] = useState<AdminTabKey>("users");

  if (user?.role_code !== "admin") {
    const roleLabel = user ? t(`common.roles.${user.role_code}`) : "—";
    return (
      <div className="mx-auto max-w-lg px-1 py-8 sm:py-12">
        <Card className="border-destructive/40">
          <CardHeader>
            <div className="flex items-center gap-2 text-destructive">
              <ShieldAlert className="h-5 w-5" />
              <CardTitle>{t("common.guard.accessDeniedTitle")}</CardTitle>
            </div>
            <CardDescription>
              {t("common.guard.accessDeniedDescription", { role: roleLabel })}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link to="/dashboard">
              <Button variant="outline">{t("common.guard.returnDashboard")}</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
            <Shield className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-2xl font-bold tracking-tight">{t("admin.title")}</h1>
            <p className="text-sm text-muted-foreground">{t("admin.subtitle")}</p>
          </div>
        </div>
        <Badge variant="destructive" className="self-start">
          {t("admin.rbacBadge")}
        </Badge>
      </div>

      <div
        role="tablist"
        aria-label={t("admin.title")}
        className="grid grid-cols-2 gap-1.5 rounded-lg border bg-card p-1.5 sm:flex sm:flex-wrap"
      >
        {ADMIN_TABS.map(({ key, icon: Icon }) => {
          const selected = activeTab === key;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setActiveTab(key)}
              className={cn(
                "inline-flex min-w-0 items-center justify-center gap-2 rounded-md px-2.5 py-2 text-xs font-medium transition-colors sm:justify-start sm:px-3 sm:text-sm",
                selected
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground"
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{t(`admin.tabs.${key}`)}</span>
            </button>
          );
        })}
      </div>

      <div>
        {activeTab === "users" && <UsersTab />}
        {activeTab === "companies" && <CompaniesTab />}
        {activeTab === "macro" && <MacroThresholdsTab />}
        {activeTab === "audit" && <AuditResetTab />}
      </div>
    </div>
  );
}
