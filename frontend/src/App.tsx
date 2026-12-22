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

const AdminPage = React.lazy(() =>
  import("@/pages/AdminPage").then((m) => ({ default: m.AdminPage }))
);
const AdvisorPage = React.lazy(() =>
  import("@/pages/AdvisorPage").then((m) => ({ default: m.AdvisorPage }))
);
const AnomaliesPage = React.lazy(() =>
  import("@/pages/AnomaliesPage").then((m) => ({ default: m.AnomaliesPage }))
);
const CompetitorsPage = React.lazy(() =>
  import("@/pages/CompetitorsPage").then((m) => ({ default: m.CompetitorsPage }))
);
const DashboardPage = React.lazy(() =>
  import("@/pages/DashboardPage").then((m) => ({ default: m.DashboardPage }))
);
const ForecastingPage = React.lazy(() =>
  import("@/pages/ForecastingPage").then((m) => ({ default: m.ForecastingPage }))
);
const LoginPage = React.lazy(() =>
  import("@/pages/LoginPage").then((m) => ({ default: m.LoginPage }))
);
const ReportsPage = React.lazy(() =>
  import("@/pages/ReportsPage").then((m) => ({ default: m.ReportsPage }))
);
const ScenariosPage = React.lazy(() =>
  import("@/pages/ScenariosPage").then((m) => ({ default: m.ScenariosPage }))
);
const SearchPage = React.lazy(() =>
  import("@/pages/SearchPage").then((m) => ({ default: m.SearchPage }))
);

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
      <div className="flex min-h-dvh items-center justify-center text-sm text-muted-foreground">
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
      <div className="mx-auto max-w-lg px-1 py-8 sm:py-12">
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

function RouteFallback() {
  const { t } = useI18n();

  return (
    <div className="flex min-h-[40vh] items-center justify-center text-sm text-muted-foreground">
      {t("common.app.loading")}
    </div>
  );
}

function LazyRoute({ children }: { children: React.ReactNode }) {
  return <React.Suspense fallback={<RouteFallback />}>{children}</React.Suspense>;
}

export function App() {
  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <I18nProvider>
          <AuthProvider>
            <CompanyProvider>
              <BrowserRouter>
                <React.Suspense fallback={<RouteFallback />}>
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
                      <Route
                        path="dashboard"
                        element={
                          <LazyRoute>
                            <DashboardPage />
                          </LazyRoute>
                        }
                      />
                      <Route
                        path="competitors"
                        element={
                          <LazyRoute>
                            <CompetitorsPage />
                          </LazyRoute>
                        }
                      />
                      <Route
                        path="anomalies"
                        element={
                          <LazyRoute>
                            <AnomaliesPage />
                          </LazyRoute>
                        }
                      />
                      <Route
                        path="forecasts"
                        element={
                          <LazyRoute>
                            <ForecastingPage />
                          </LazyRoute>
                        }
                      />
                      <Route
                        path="scenarios"
                        element={
                          <LazyRoute>
                            <ScenariosPage />
                          </LazyRoute>
                        }
                      />
                      <Route
                        path="advisor"
                        element={
                          <LazyRoute>
                            <AdvisorPage />
                          </LazyRoute>
                        }
                      />
                      <Route
                        path="reports"
                        element={
                          <LazyRoute>
                            <ReportsPage />
                          </LazyRoute>
                        }
                      />
                      <Route
                        path="search"
                        element={
                          <LazyRoute>
                            <SearchPage />
                          </LazyRoute>
                        }
                      />
                      <Route
                        path="admin"
                        element={
                          <RequireAdmin>
                            <LazyRoute>
                              <AdminPage />
                            </LazyRoute>
                          </RequireAdmin>
                        }
                      />
                    </Route>
                    <Route path="*" element={<Navigate to="/dashboard" replace />} />
                  </Routes>
                </React.Suspense>
              </BrowserRouter>
            </CompanyProvider>
          </AuthProvider>
        </I18nProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;
