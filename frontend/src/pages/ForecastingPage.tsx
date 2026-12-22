import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Activity, Cpu, Play, TrendingUp } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FeatureImportanceChart } from "@/features/forecasts/FeatureImportanceChart";
import { ForecastChart } from "@/features/forecasts/ForecastChart";
import {
  FORECAST_HORIZONS,
  FORECAST_MODELS,
  TARGET_METRICS,
  formatMetricValue,
  formatNumber,
  formatPeriodLabel,
  type ForecastModelName,
  type ForecastRunRequest,
  type ForecastRunResponse,
  type TargetMetric,
} from "@/features/forecasts/types";
import { apiRequest } from "@/lib/api";
import { useCompany } from "@/lib/company-context";
import { useI18n } from "@/lib/i18n";

export function ForecastingPage() {
  const { selectedCompanyId, selectedCompany } = useCompany();
  const { locale, t } = useI18n();
  const queryClient = useQueryClient();

  const [targetMetric, setTargetMetric] = useState<TargetMetric>("revenue");
  const [modelName, setModelName] = useState<ForecastModelName>("HistGradientBoostingRegressor");
  const [horizonMonths, setHorizonMonths] = useState<number>(6);
  const [activeRun, setActiveRun] = useState<ForecastRunResponse | null>(null);
  const autoSeededRef = useRef<Set<number>>(new Set());

  const latestQuery = useQuery<ForecastRunResponse[]>({
    queryKey: ["forecasts-latest", selectedCompanyId],
    queryFn: () =>
      apiRequest<ForecastRunResponse[]>(`/forecasts/latest?company_id=${selectedCompanyId}`),
    enabled: selectedCompanyId !== null,
  });

  const runMutation = useMutation<ForecastRunResponse, Error, ForecastRunRequest>({
    mutationFn: (payload) =>
      apiRequest<ForecastRunResponse>("/forecasts/run", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: (created) => {
      setActiveRun(created);
      void queryClient.invalidateQueries({ queryKey: ["forecasts-latest", selectedCompanyId] });
    },
  });

  useEffect(() => {
    setActiveRun(null);
  }, [selectedCompanyId]);

  useEffect(() => {
    if (selectedCompanyId === null || latestQuery.isLoading || !latestQuery.data) return;
    if (latestQuery.data.length > 0) {
      if (!activeRun || activeRun.company_id !== selectedCompanyId) {
        setActiveRun(latestQuery.data[0]);
      }
      return;
    }
    if (!autoSeededRef.current.has(selectedCompanyId) && !runMutation.isPending) {
      autoSeededRef.current.add(selectedCompanyId);
      runMutation.mutate({
        company_id: selectedCompanyId,
        target_metric: targetMetric,
        model_name: modelName,
        horizon_months: horizonMonths,
      });
    }
  }, [
    selectedCompanyId,
    latestQuery.isLoading,
    latestQuery.data,
    activeRun,
    runMutation,
    targetMetric,
    modelName,
    horizonMonths,
  ]);

  const handleRunForecast = () => {
    if (selectedCompanyId === null) return;
    runMutation.mutate({
      company_id: selectedCompanyId,
      target_metric: targetMetric,
      model_name: modelName,
      horizon_months: horizonMonths,
    });
  };

  const brandColor = selectedCompany?.brand_color ?? "#2563eb";
  const qualityVariant =
    activeRun && activeRun.metrics.mape <= 5
      ? "success"
      : activeRun && activeRun.metrics.mape <= 12
        ? "warning"
        : "destructive";
  const qualityKey =
    activeRun && activeRun.metrics.mape <= 5
      ? "forecasts.accuracy.qualityStrong"
      : activeRun && activeRun.metrics.mape <= 12
        ? "forecasts.accuracy.qualityGood"
        : "forecasts.accuracy.qualityWatch";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight">{t("forecasts.title")}</h1>
            {selectedCompany && (
              <Badge variant="secondary" className="font-mono">
                {selectedCompany.ticker}
              </Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground">{t("forecasts.subtitle")}</p>
        </div>
      </div>

      <Card>
        <CardContent className="pt-5">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4 xl:items-end">
            <label className="min-w-0 space-y-1.5 text-xs font-medium text-muted-foreground">
              <span>{t("forecasts.controls.targetMetric")}</span>
              <select
                aria-label={t("forecasts.controls.targetMetric")}
                value={targetMetric}
                onChange={(e) => setTargetMetric(e.target.value as TargetMetric)}
                className="h-9 w-full min-w-0 rounded-md border border-input bg-background px-2.5 text-base font-medium text-foreground sm:text-sm"
              >
                {TARGET_METRICS.map((m) => (
                  <option key={m} value={m}>
                    {t(`forecasts.metrics.${m}`)}
                  </option>
                ))}
              </select>
            </label>

            <label className="min-w-0 space-y-1.5 text-xs font-medium text-muted-foreground">
              <span>{t("forecasts.controls.model")}</span>
              <select
                aria-label={t("forecasts.controls.model")}
                value={modelName}
                onChange={(e) => setModelName(e.target.value as ForecastModelName)}
                className="h-9 w-full min-w-0 rounded-md border border-input bg-background px-2.5 text-base font-medium text-foreground sm:text-sm"
              >
                {FORECAST_MODELS.map((m) => (
                  <option key={m} value={m}>
                    {t(`forecasts.models.${m}`)}
                  </option>
                ))}
              </select>
            </label>

            <label className="min-w-0 space-y-1.5 text-xs font-medium text-muted-foreground">
              <span>{t("forecasts.controls.horizon")}</span>
              <select
                aria-label={t("forecasts.controls.horizon")}
                value={horizonMonths}
                onChange={(e) => setHorizonMonths(Number(e.target.value))}
                className="h-9 w-full min-w-0 rounded-md border border-input bg-background px-2.5 text-base font-medium text-foreground sm:text-sm"
              >
                {FORECAST_HORIZONS.map((h) => (
                  <option key={h} value={h}>
                    {t("forecasts.controls.horizonOption", { months: h })}
                  </option>
                ))}
              </select>
            </label>

            <Button
              type="button"
              onClick={handleRunForecast}
              disabled={selectedCompanyId === null || runMutation.isPending}
              className="w-full"
            >
              <Play className="h-4 w-4" />
              {runMutation.isPending
                ? t("forecasts.controls.running")
                : t("forecasts.controls.runForecast")}
            </Button>
          </div>
          {runMutation.isError && (
            <p className="mt-3 text-sm text-destructive">{t("forecasts.states.error")}</p>
          )}
        </CardContent>
      </Card>

      {latestQuery.isLoading || (runMutation.isPending && !activeRun) ? (
        <Card>
          <CardContent className="flex h-44 items-center justify-center text-sm text-muted-foreground">
            {t("forecasts.states.loading")}
          </CardContent>
        </Card>
      ) : !activeRun ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-2 py-12 text-center">
            <TrendingUp className="h-8 w-8 text-muted-foreground" />
            <h3 className="text-base font-semibold">{t("forecasts.states.emptyTitle")}</h3>
            <p className="max-w-md text-sm text-muted-foreground">
              {t("forecasts.states.emptySubtitle")}
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardContent className="pt-5 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-muted-foreground">
                    {t("forecasts.accuracy.mape")}
                  </span>
                  <Badge variant={qualityVariant}>{t(qualityKey)}</Badge>
                </div>
                <div className="text-2xl font-bold tabular-nums">
                  {t("forecasts.units.pct", { value: formatNumber(activeRun.metrics.mape, locale, 2) })}
                </div>
                <p className="text-xs text-muted-foreground">{t("forecasts.accuracy.mapeHint")}</p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-5 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-muted-foreground">
                    {t("forecasts.accuracy.mae")}
                  </span>
                  <Activity className="h-4 w-4 text-muted-foreground" />
                </div>
                <div className="text-2xl font-bold tabular-nums">
                  {formatMetricValue(activeRun.metrics.mae, activeRun.target_metric, locale, t)}
                </div>
                <p className="text-xs text-muted-foreground">{t("forecasts.accuracy.maeHint")}</p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-5 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-muted-foreground">
                    {t("forecasts.accuracy.r2")}
                  </span>
                  <Cpu className="h-4 w-4 text-muted-foreground" />
                </div>
                <div className="text-2xl font-bold tabular-nums">
                  {formatNumber(activeRun.metrics.r2, locale, 3)}
                </div>
                <p className="text-xs text-muted-foreground">{t("forecasts.accuracy.r2Hint")}</p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-5 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-muted-foreground">
                    {t("forecasts.controls.model")}
                  </span>
                  <Badge variant="outline">
                    {t("forecasts.accuracy.horizonBadge", { months: activeRun.horizon_months })}
                  </Badge>
                </div>
                <div className="truncate text-base font-bold">
                  {t(`forecasts.models.${activeRun.model_name}`)}
                </div>
                <p className="text-xs text-muted-foreground">
                  {t(`forecasts.metrics.${activeRun.target_metric}`)}
                </p>
              </CardContent>
            </Card>
          </div>

          <ForecastChart run={activeRun} brandColor={brandColor} />

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <FeatureImportanceChart
              items={activeRun.feature_importances}
              brandColor={brandColor}
            />

            <Card>
              <CardHeader>
                <CardTitle>{t("forecasts.table.title")}</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto rounded-md border">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
                      <tr>
                        <th className="sticky left-0 z-10 bg-muted/95 px-2.5 py-2 text-left font-semibold whitespace-nowrap sm:px-3">
                          {t("forecasts.table.period")}
                        </th>
                        <th className="px-2.5 py-2 text-right font-semibold whitespace-nowrap sm:px-3">
                          {t("forecasts.table.pointPred")}
                        </th>
                        <th className="px-2.5 py-2 text-right font-semibold whitespace-nowrap sm:px-3">
                          {t("forecasts.table.lowerCi")}
                        </th>
                        <th className="px-2.5 py-2 text-right font-semibold whitespace-nowrap sm:px-3">
                          {t("forecasts.table.upperCi")}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {activeRun.forecast_points.map((pt) => (
                        <tr key={pt.period} className="hover:bg-muted/30">
                          <td className="sticky left-0 z-10 bg-card px-2.5 py-2 font-medium whitespace-nowrap sm:px-3">
                            {formatPeriodLabel(pt.period, locale)}
                          </td>
                          <td className="px-2.5 py-2 text-right font-semibold tabular-nums whitespace-nowrap text-emerald-600 dark:text-emerald-400 sm:px-3">
                            {formatMetricValue(pt.point_pred, activeRun.target_metric, locale, t)}
                          </td>
                          <td className="px-2.5 py-2 text-right tabular-nums whitespace-nowrap text-muted-foreground sm:px-3">
                            {formatMetricValue(pt.lower_ci, activeRun.target_metric, locale, t)}
                          </td>
                          <td className="px-2.5 py-2 text-right tabular-nums whitespace-nowrap text-muted-foreground sm:px-3">
                            {formatMetricValue(pt.upper_ci, activeRun.target_metric, locale, t)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>{t("forecasts.controls.recentRuns")}</CardTitle>
            </CardHeader>
            <CardContent>
              {!latestQuery.data || latestQuery.data.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t("forecasts.history.empty")}</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {latestQuery.data.map((run) => (
                    <Button
                      key={run.id}
                      type="button"
                      size="sm"
                      variant={activeRun.id === run.id ? "default" : "outline"}
                      className="h-auto max-w-full whitespace-normal py-1.5 text-left leading-snug"
                      onClick={() => setActiveRun(run)}
                    >
                      {t("forecasts.history.runSummary", {
                        model: run.model_name === "Ridge" ? "Ridge" : "HGBR",
                        metric: t(`forecasts.metrics.${run.target_metric}`),
                        horizon: run.horizon_months,
                        mape: formatNumber(run.metrics.mape, locale, 1),
                      })}
                    </Button>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
