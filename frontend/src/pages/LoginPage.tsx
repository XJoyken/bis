import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Globe, Lock, Mail, Moon, ShieldCheck, Sparkles, Sun, UserCheck } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { apiRequest } from "@/lib/api";
import { type DemoAccountInfo, type RoleCode, useAuth } from "@/lib/auth-context";
import { useI18n } from "@/lib/i18n";
import { useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

export function LoginPage() {
  const { user, login, demoLogin, updatePreferredLocale } = useAuth();
  const { locale, t } = useI18n();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [email, setEmail] = useState("ceo@stratos.local");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [demoAccounts, setDemoAccounts] = useState<DemoAccountInfo[]>([]);

  useEffect(() => {
    if (user) {
      navigate("/dashboard", { replace: true });
    }
  }, [user, navigate]);

  useEffect(() => {
    apiRequest<DemoAccountInfo[]>("/auth/demo-accounts")
      .then(setDemoAccounts)
      .catch(() => {
        setDemoAccounts([
          {
            role_code: "executive",
            role_name: "Executive",
            email: "ceo@stratos.local",
            full_name: "Elena Vance",
            department: "Executive Board",
          },
          {
            role_code: "analyst",
            role_name: "Financial Analyst",
            email: "analyst@stratos.local",
            full_name: "Timur Kassymov",
            department: "FP&A Analytics",
          },
          {
            role_code: "admin",
            role_name: "System Administrator",
            email: "admin@stratos.local",
            full_name: "Daniel Kim",
            department: "Platform Operations",
          },
        ]);
      });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email, password);
      navigate("/dashboard", { replace: true });
    } catch {
      setError(t("common.auth.invalidCredentials"));
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickDemo = async (role: RoleCode) => {
    setError(null);
    setSubmitting(true);
    try {
      await demoLogin(role);
      navigate("/dashboard", { replace: true });
    } catch {
      setError(t("common.auth.invalidCredentials"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-background px-3 py-4 sm:p-4">
      <div className="mb-5 flex w-full max-w-5xl items-center justify-between gap-2 sm:mb-6 sm:gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground font-bold">
            S
          </div>
          <div className="min-w-0">
            <div className="truncate text-lg font-bold tracking-tight">{t("common.app.name")}</div>
            <div className="line-clamp-2 text-xs text-muted-foreground sm:truncate">{t("common.app.tagline")}</div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <div className="inline-flex items-center rounded-md border bg-card p-0.5 shadow-sm">
            <Globe className="mx-1.5 hidden h-3.5 w-3.5 text-muted-foreground sm:mx-2 sm:block" />
            <button
              type="button"
              onClick={() => void updatePreferredLocale("en")}
              className={cn(
                "rounded px-2 py-1 text-xs font-semibold transition-colors sm:px-2.5",
                locale === "en" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
              )}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => void updatePreferredLocale("ru")}
              className={cn(
                "rounded px-2 py-1 text-xs font-semibold transition-colors sm:px-2.5",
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
        </div>
      </div>

      <div className="grid w-full max-w-5xl grid-cols-1 gap-4 sm:gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-xl">{t("common.auth.title")}</CardTitle>
            <CardDescription>{t("common.auth.subtitle")}</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="login-email" className="text-xs font-medium text-muted-foreground">
                  {t("common.auth.emailLabel")}
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="login-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={t("common.auth.emailPlaceholder")}
                    className="pl-8"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="login-password" className="text-xs font-medium text-muted-foreground">
                  {t("common.auth.passwordLabel")}
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="login-password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={t("common.auth.passwordPlaceholder")}
                    className="pl-8"
                  />
                </div>
              </div>

              {error && (
                <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                  {error}
                </div>
              )}

              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting ? t("common.auth.signingIn") : t("common.auth.submit")}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" />
              <CardTitle className="text-base">{t("common.auth.quickDemoTitle")}</CardTitle>
            </div>
            <CardDescription>{t("common.auth.quickDemoSubtitle")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {demoAccounts.map((acct) => (
              <div
                key={acct.role_code}
                className="flex flex-col gap-2.5 rounded-lg border bg-background/60 p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-foreground">{acct.full_name}</span>
                  <Badge
                    className="shrink-0"
                    variant={
                      acct.role_code === "admin"
                        ? "destructive"
                        : acct.role_code === "analyst"
                          ? "warning"
                          : "default"
                    }
                  >
                    {t(`common.roles.${acct.role_code}`)}
                  </Badge>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-xs text-muted-foreground">{acct.email}</div>
                    {acct.department && (
                      <div className="truncate text-[11px] text-muted-foreground/80">
                        {acct.department}
                      </div>
                    )}
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="w-full shrink-0 sm:w-auto"
                    disabled={submitting}
                    onClick={() => void handleQuickDemo(acct.role_code)}
                  >
                    {acct.role_code === "admin" ? (
                      <ShieldCheck className="h-3.5 w-3.5" />
                    ) : (
                      <UserCheck className="h-3.5 w-3.5" />
                    )}
                    <span>{t("common.auth.loginAs", { role: t(`common.roles.${acct.role_code}`) })}</span>
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
