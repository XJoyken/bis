import React from "react";
import { BrowserRouter, Link, Navigate, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ShieldAlert } from "lucide-react";

import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AuthProvider, useAuth } from "@/lib/auth-context";
import { CompanyProvider } from "@/lib/company-context";
import { I18nProvider, useI18n } from "@/lib/i18n";
import { ThemeProvider } from "@/lib/theme";
import { AdminPage } from "@/pages/AdminPage";
import { AdvisorPage } from "@/pages/AdvisorPage";
import { AnomaliesPage } from "@/pages/AnomaliesPage";
import { CompetitorsPage } from "@/pages/CompetitorsPage";
import { DashboardPage } from "@/pages/DashboardPage";
import { ForecastingPage } from "@/pages/ForecastingPage";
import { LoginPage } from "@/pages/LoginPage";
import { ReportsPage } from "@/pages/ReportsPage";
import { ScenariosPage } from "@/pages/ScenariosPage";
import { SearchPage } from "@/pages/SearchPage";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();
  const { t } = useI18n();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
        {t("common.app.loading")}
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

function RequireAdmin({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const { t } = useI18n();

  if (user?.role_code !== "admin") {
    const roleLabel = user ? t(`common.roles.${user.role_code}`) : "—";
    return (
      <div className="mx-auto max-w-lg py-12">
        <Card className="border-destructive/40">
          <CardHeader>
            <div className="flex items-center gap-2 text-destructive">
              <ShieldAlert className="h-5 w-5" />
              <CardTitle>{t("common.guard.accessDeniedTitle")}</CardTitle>
            </div>
            <CardDescription>{t("common.guard.accessDeniedDescription", { role: roleLabel })}</CardDescription>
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

  return <>{children}</>;
}

export function App() {
  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <I18nProvider>
          <AuthProvider>
            <CompanyProvider>
              <BrowserRouter>
                <Routes>
                  <Route path="/login" element={<LoginPage />} />
                  <Route
                    path="/"
                    element={
                      <RequireAuth>
                        <AppShell />
                      </RequireAuth>
                    }
                  >
                    <Route index element={<Navigate to="/dashboard" replace />} />
                    <Route path="dashboard" element={<DashboardPage />} />
                    <Route path="competitors" element={<CompetitorsPage />} />
                    <Route path="anomalies" element={<AnomaliesPage />} />
                    <Route path="forecasts" element={<ForecastingPage />} />
                    <Route path="scenarios" element={<ScenariosPage />} />
                    <Route path="advisor" element={<AdvisorPage />} />
                    <Route path="reports" element={<ReportsPage />} />
                    <Route path="search" element={<SearchPage />} />
                    <Route
                      path="admin"
                      element={
                        <RequireAdmin>
                          <AdminPage />
                        </RequireAdmin>
                      }
                    />
                  </Route>
                  <Route path="*" element={<Navigate to="/dashboard" replace />} />
                </Routes>
              </BrowserRouter>
            </CompanyProvider>
          </AuthProvider>
        </I18nProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;
