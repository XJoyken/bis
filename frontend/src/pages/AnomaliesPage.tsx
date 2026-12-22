import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  ClipboardEdit,
  Eye,
  Filter,
  Radar,
  RefreshCw,
  Search,
  ShieldAlert,
  UserCheck,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  fetchAnomalies,
  runAnomalyScan,
  updateAnomalyTriage,
} from "@/features/anomalies/api";
import {
  formatMethodLabel,
  formatMetricLabel,
  formatMetricValue,
  formatProductLineLabel,
  formatRegionLabel,
} from "@/features/anomalies/formatters";
import { TriageDialog } from "@/features/anomalies/TriageDialog";
import type {
  AnomalyItem,
  AnomalyStatus,
  AnomalyUpdatePayload,
  SeverityLevel,
} from "@/features/anomalies/types";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useCompany } from "@/lib/company-context";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const SEVERITIES: Array<SeverityLevel | ""> = ["", "critical", "high", "medium", "low"];
const STATUSES: Array<AnomalyStatus | ""> = ["", "open", "investigating", "mitigated", "dismissed"];

export function AnomaliesPage() {
  const { user } = useAuth();
  const { companies, selectedCompanyId, selectedCompany, setSelectedCompanyId } = useCompany();
  const { locale, t } = useI18n();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const companyIdParam = searchParams.get("company_id");
  const anomalyIdParam = searchParams.get("anomaly_id");
  const appliedCompanyParamRef = useRef<string | null>(null);
  const appliedAnomalyParamRef = useRef<string | null>(null);
  const rowRefs = useRef<Record<number, HTMLDivElement | null>>({});

  const canManage = user?.role_code === "analyst" || user?.role_code === "admin";

  const [scopeAll, setScopeAll] = useState(false);
  const [severityFilter, setSeverityFilter] = useState<SeverityLevel | "">("");
  const [statusFilter, setStatusFilter] = useState<AnomalyStatus | "">("");
  const [searchText, setSearchText] = useState("");
  const [activeAnomaly, setActiveAnomaly] = useState<AnomalyItem | null>(null);
  const [highlightedAnomalyId, setHighlightedAnomalyId] = useState<number | null>(null);
  const [banner, setBanner] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [triageError, setTriageError] = useState<string | null>(null);

  const effectiveCompanyId = scopeAll ? null : selectedCompanyId;

  const clearAnomalyParam = () => {
    if (!searchParams.has("anomaly_id")) return;
    const next = new URLSearchParams(searchParams);
    next.delete("anomaly_id");
    setSearchParams(next, { replace: true });
  };

  useEffect(() => {
    if (!companyIdParam) {
      appliedCompanyParamRef.current = null;
      return;
    }
    if (companies.length === 0 || appliedCompanyParamRef.current === companyIdParam) {
      return;
    }
    const parsedCompanyId = Number(companyIdParam);
    if (Number.isInteger(parsedCompanyId) && companies.some((c) => c.id === parsedCompanyId)) {
      appliedCompanyParamRef.current = companyIdParam;
      setScopeAll(false);
      setSelectedCompanyId(parsedCompanyId);
    }
  }, [companyIdParam, companies, setSelectedCompanyId]);

  useEffect(() => {
    if (anomalyIdParam && appliedAnomalyParamRef.current !== anomalyIdParam) {
      setSeverityFilter("");
      setStatusFilter("");
      setSearchText("");
    }
  }, [anomalyIdParam]);

  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ["anomalies", effectiveCompanyId, severityFilter, statusFilter, locale],
    queryFn: () =>
      fetchAnomalies({
        companyId: effectiveCompanyId,
        severity: severityFilter,
        status: statusFilter,
        locale,
      }),
    enabled: scopeAll || selectedCompanyId !== null,
  });

  useEffect(() => {
    if (!anomalyIdParam) {
      appliedAnomalyParamRef.current = null;
      return;
    }
    if (appliedAnomalyParamRef.current === anomalyIdParam) {
      return;
    }
    const parsedAnomalyId = Number(anomalyIdParam);
    if (!Number.isInteger(parsedAnomalyId)) {
      return;
    }
    if (companyIdParam) {
      const expectedCompanyId = Number(companyIdParam);
      if (
        !scopeAll &&
        Number.isInteger(expectedCompanyId) &&
        companies.some((c) => c.id === expectedCompanyId) &&
        effectiveCompanyId !== expectedCompanyId
      ) {
        return;
      }
    }
    if (isLoading || !data) {
      return;
    }
    const target = data.items.find((item) => item.id === parsedAnomalyId);
    if (target) {
      appliedAnomalyParamRef.current = anomalyIdParam;
      setHighlightedAnomalyId(target.id);
      setTriageError(null);
      setActiveAnomaly(target);
      window.requestAnimationFrame(() => {
        rowRefs.current[target.id]?.scrollIntoView({ behavior: "smooth", block: "center" });
      });
    } else if (!scopeAll && !isFetching) {
      setScopeAll(true);
    }
  }, [
    anomalyIdParam,
    companyIdParam,
    companies,
    data,
    effectiveCompanyId,
    isFetching,
    isLoading,
    scopeAll,
  ]);

  const scanMutation = useMutation({
    mutationFn: () => runAnomalyScan(effectiveCompanyId),
    onSuccess: (res) => {
      const msgKey = res.new_anomalies > 0 ? "anomalies.scan.successBanner" : "anomalies.scan.noNewBanner";
      setBanner({
        kind: "success",
        text: t(msgKey, {
          scanned: res.scanned_records,
          added: res.new_anomalies,
          open: res.total_open_anomalies,
        }),
      });
      void queryClient.invalidateQueries({ queryKey: ["anomalies"] });
    },
    onError: (err) => {
      const detail = err instanceof ApiError ? err.detail : String(err);
      setBanner({ kind: "error", text: t("anomalies.scan.errorBanner", { detail }) });
    },
  });

  const triageMutation = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: AnomalyUpdatePayload }) =>
      updateAnomalyTriage(id, payload, locale),
    onSuccess: () => {
      setTriageError(null);
      setActiveAnomaly(null);
      clearAnomalyParam();
      setBanner({ kind: "success", text: t("anomalies.triage.savedSuccess") });
      void queryClient.invalidateQueries({ queryKey: ["anomalies"] });
    },
    onError: (err) => {
      const detail = err instanceof ApiError ? err.detail : String(err);
      setTriageError(t("anomalies.triage.saveError", { detail }));
    },
  });

  const resolvedActiveAnomaly = useMemo(() => {
    if (!activeAnomaly) return null;
    return data?.items.find((item) => item.id === activeAnomaly.id) ?? activeAnomaly;
  }, [activeAnomaly, data?.items]);

  const filteredItems = useMemo(() => {
    const items = data?.items ?? [];
    const q = searchText.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) => {
      const haystack = [
        item.title,
        item.summary,
        item.region,
        formatRegionLabel(t, item.region),
        item.product_line,
        formatProductLineLabel(t, item.product_line),
        item.metric_name,
        formatMetricLabel(t, item.metric_name),
        formatMethodLabel(t, item.detection_method),
        item.company_name,
        item.company_ticker,
        item.assigned_to_name ?? "",
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [data?.items, searchText, t]);

  const openRisksCount =
    (data?.counts_by_status.open ?? 0) + (data?.counts_by_status.investigating ?? 0);
  const criticalCount = data?.counts_by_severity.critical ?? 0;
  const highCount = data?.counts_by_severity.high ?? 0;
  const closedCount =
    (data?.counts_by_status.mitigated ?? 0) + (data?.counts_by_status.dismissed ?? 0);

  const severityBadgeVariant = (severity: SeverityLevel) => {
    if (severity === "critical") return "destructive" as const;
    if (severity === "high") return "warning" as const;
    if (severity === "medium") return "secondary" as const;
    return "outline" as const;
  };

  const statusBadgeVariant = (status: AnomalyStatus) => {
    if (status === "mitigated") return "success" as const;
    if (status === "investigating") return "warning" as const;
    if (status === "open") return "destructive" as const;
    return "outline" as const;
  };

  const hasFilters = Boolean(severityFilter || statusFilter || searchText.trim());

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight">{t("anomalies.title")}</h1>
          <p className="text-sm text-muted-foreground">{t("anomalies.subtitle")}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-md border bg-card p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setScopeAll(false)}
              className={cn(
                "rounded px-2.5 py-1.5 font-medium transition-colors",
                !scopeAll ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {selectedCompany ? `${selectedCompany.ticker}` : t("anomalies.scope.selectedCompany")}
            </button>
            <button
              type="button"
              onClick={() => setScopeAll(true)}
              className={cn(
                "rounded px-2.5 py-1.5 font-medium transition-colors",
                scopeAll ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {t("anomalies.scope.allCompanies")}
            </button>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void refetch()}
            disabled={isFetching}
          >
            <RefreshCw className={cn("h-3.5 w-3.5", isFetching && "animate-spin")} />
            {t("anomalies.actions.refresh")}
          </Button>

          {canManage && (
            <Button
              type="button"
              size="sm"
              className="w-full sm:w-auto"
              onClick={() => scanMutation.mutate()}
              disabled={scanMutation.isPending}
            >
              <Radar className={cn("h-4 w-4", scanMutation.isPending && "animate-spin")} />
              {scanMutation.isPending ? t("anomalies.actions.scanning") : t("anomalies.actions.runScan")}
            </Button>
          )}
        </div>
      </div>

      {!canManage && (
        <div className="flex items-start gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-900 dark:text-amber-200">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <div className="font-semibold">{t("anomalies.rbac.executiveNoticeTitle")}</div>
            <p className="mt-0.5 text-xs opacity-90">{t("anomalies.rbac.executiveNoticeBody")}</p>
          </div>
        </div>
      )}

      {banner && (
        <div
          className={cn(
            "flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-sm",
            banner.kind === "success"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200"
              : "border-destructive/40 bg-destructive/10 text-destructive"
          )}
        >
          <span>{banner.text}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="text-xs font-semibold underline-offset-2 hover:underline"
          >
            {t("common.actions.close")}
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {t("anomalies.kpi.openRisks")}
            </CardTitle>
            <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{openRisksCount}</div>
            <p className="mt-1 text-xs text-muted-foreground">{t("anomalies.kpi.openRisksHint")}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {t("anomalies.kpi.critical")}
            </CardTitle>
            <AlertOctagon className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-destructive">{criticalCount}</div>
            <p className="mt-1 text-xs text-muted-foreground">{t("anomalies.kpi.criticalHint")}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {t("anomalies.kpi.high")}
            </CardTitle>
            <Radar className="h-4 w-4 text-orange-600 dark:text-orange-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{highCount}</div>
            <p className="mt-1 text-xs text-muted-foreground">{t("anomalies.kpi.highHint")}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {t("anomalies.kpi.mitigated")}
            </CardTitle>
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-700 dark:text-emerald-400">{closedCount}</div>
            <p className="mt-1 text-xs text-muted-foreground">{t("anomalies.kpi.mitigatedHint")}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="space-y-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="relative w-full md:max-w-md">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder={t("anomalies.filters.searchPlaceholder")}
                className="pl-8"
              />
            </div>

            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Filter className="h-3.5 w-3.5" />
              <span>{t("anomalies.list.countLabel", { count: filteredItems.length })}</span>
              {hasFilters && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setSeverityFilter("");
                    setStatusFilter("");
                    setSearchText("");
                  }}
                >
                  {t("anomalies.actions.clearFilters")}
                </Button>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex w-full flex-nowrap items-center gap-1.5 overflow-x-auto scrollbar-none pb-1 sm:flex-wrap lg:w-auto lg:pb-0">
              <span className="mr-1 shrink-0 text-xs font-medium text-muted-foreground">
                {t("anomalies.filters.severityLabel")}:
              </span>
              {SEVERITIES.map((sev) => {
                const active = severityFilter === sev;
                const count = sev ? data?.counts_by_severity[sev] ?? 0 : null;
                return (
                  <button
                    key={sev || "all"}
                    type="button"
                    onClick={() => setSeverityFilter(sev)}
                    className={cn(
                      "shrink-0 rounded-full border px-2.5 py-1.5 text-xs font-medium transition-colors",
                      active
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {sev ? t(`anomalies.severity.${sev}`) : t("anomalies.filters.all")}
                    {count !== null ? ` (${count})` : ""}
                  </button>
                );
              })}
            </div>

            <div className="flex w-full flex-nowrap items-center gap-1.5 overflow-x-auto scrollbar-none pb-1 sm:flex-wrap lg:w-auto lg:pb-0">
              <span className="mr-1 shrink-0 text-xs font-medium text-muted-foreground">
                {t("anomalies.filters.statusLabel")}:
              </span>
              {STATUSES.map((st) => {
                const active = statusFilter === st;
                const count = st ? data?.counts_by_status[st] ?? 0 : null;
                return (
                  <button
                    key={st || "all"}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={cn(
                      "shrink-0 rounded-full border px-2.5 py-1.5 text-xs font-medium transition-colors",
                      active
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {st ? t(`anomalies.status.${st}`) : t("anomalies.filters.all")}
                    {count !== null ? ` (${count})` : ""}
                  </button>
                );
              })}
            </div>
          </div>
        </CardHeader>

        <CardContent>
          {isLoading ? (
            <div className="py-12 text-center text-sm text-muted-foreground">
              {t("anomalies.list.loading")}
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="rounded-lg border border-dashed py-12 px-4 text-center">
              <CardTitle className="text-base">{t("anomalies.list.emptyTitle")}</CardTitle>
              <CardDescription className="mx-auto mt-1 max-w-md">
                {t("anomalies.list.emptyBody")}
              </CardDescription>
            </div>
          ) : (
            <div className="divide-y rounded-lg border">
              {filteredItems.map((item) => (
                <div
                  key={item.id}
                  ref={(el) => {
                    rowRefs.current[item.id] = el;
                  }}
                  data-anomaly-id={item.id}
                  className={cn(
                    "flex flex-col gap-4 p-4 transition-colors hover:bg-muted/30 lg:flex-row lg:items-start lg:justify-between",
                    highlightedAnomalyId === item.id && "ring-2 ring-primary ring-inset bg-primary/5"
                  )}
                >
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={severityBadgeVariant(item.severity)}>
                        {t(`anomalies.severity.${item.severity}`)}
                      </Badge>
                      <Badge variant={statusBadgeVariant(item.status)}>
                        {t(`anomalies.status.${item.status}`)}
                      </Badge>
                      <Badge variant="outline">{formatMethodLabel(t, item.detection_method)}</Badge>
                      <span className="text-xs font-medium text-muted-foreground">
                        {item.company_ticker} • {item.period_date}
                      </span>
                    </div>

                    <div>
                      <h3 className="text-sm font-semibold leading-snug">{item.title}</h3>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{item.summary}</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      <span>
                        <strong className="font-medium text-foreground">{t("anomalies.list.region")}:</strong>{" "}
                        {formatRegionLabel(t, item.region)}
                      </span>
                      <span>
                        <strong className="font-medium text-foreground">{t("anomalies.list.productLine")}:</strong>{" "}
                        {formatProductLineLabel(t, item.product_line)}
                      </span>
                      <span>
                        <strong className="font-medium text-foreground">
                          {formatMetricLabel(t, item.metric_name)}:
                        </strong>{" "}
                        <span className="font-semibold text-destructive">
                          {formatMetricValue(item.metric_name, item.actual_value, locale)}
                        </span>{" "}
                        / {formatMetricValue(item.metric_name, item.expected_value, locale)}
                      </span>
                      <span>
                        <strong className="font-medium text-foreground">{t("anomalies.list.score")}:</strong>{" "}
                        {item.anomaly_score.toFixed(2)}
                      </span>
                    </div>

                    {item.resolution_notes && (
                      <div className="rounded-md bg-muted/50 px-3 py-2 text-xs">
                        <span className="font-semibold text-foreground">
                          {t("anomalies.list.resolutionNotes")}:{" "}
                        </span>
                        <span className="text-muted-foreground">{item.resolution_notes}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex shrink-0 flex-row flex-wrap items-center justify-between gap-3 lg:flex-col lg:items-end">
                    <div className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
                      <UserCheck className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">
                        {item.assigned_to_name ?? t("anomalies.list.unassigned")}
                      </span>
                    </div>

                    <Button
                      type="button"
                      size="sm"
                      variant={canManage ? "default" : "outline"}
                      onClick={() => {
                        setTriageError(null);
                        setActiveAnomaly(item);
                      }}
                    >
                      {canManage ? (
                        <>
                          <ClipboardEdit className="h-3.5 w-3.5" />
                          {t("anomalies.actions.triage")}
                        </>
                      ) : (
                        <>
                          <Eye className="h-3.5 w-3.5" />
                          {t("anomalies.actions.inspect")}
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <TriageDialog
        anomaly={resolvedActiveAnomaly}
        analysts={data?.assignable_analysts ?? []}
        canEdit={canManage}
        isSaving={triageMutation.isPending}
        errorMessage={triageError}
        onClose={() => {
          setTriageError(null);
          setActiveAnomaly(null);
          clearAnomalyParam();
        }}
        onSave={(id, payload) => triageMutation.mutate({ id, payload })}
      />
    </div>
  );
}
