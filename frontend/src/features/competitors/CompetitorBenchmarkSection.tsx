import { useMemo, useState } from "react";
import { ArrowDownRight, ArrowUpRight, Trophy } from "lucide-react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  CHART_AXIS_LINE,
  CHART_COLORS,
  CHART_GRID_PROPS,
  CHART_LINE_CURSOR,
  CHART_TICK_MD,
  CHART_TICK_SM,
  CHART_TOOLTIP_CONTENT_STYLE,
  CHART_TOOLTIP_ITEM_STYLE,
  CHART_TOOLTIP_LABEL_STYLE,
  CHART_TOOLTIP_WRAPPER_STYLE,
  makeActiveDot,
  useCompactChart,
} from "@/lib/chart-theme";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import {
  formatCompMetric,
  formatCompNumber,
  formatTimelineLabel,
  type CompetitorComparisonResponse,
  type CompetitorMetric,
} from "./types";

interface CompetitorBenchmarkSectionProps {
  data: CompetitorComparisonResponse | undefined;
  isLoading: boolean;
  metric: CompetitorMetric;
  startYear: number;
  endYear: number;
  onMetricChange: (metric: CompetitorMetric) => void;
  onStartYearChange: (year: number) => void;
  onEndYearChange: (year: number) => void;
}

const METRIC_OPTIONS: CompetitorMetric[] = ["revenue", "ebitda_margin", "market_share_pct"];

export function CompetitorBenchmarkSection({
  data,
  isLoading,
  metric,
  startYear,
  endYear,
  onMetricChange,
  onStartYearChange,
  onEndYearChange,
}: CompetitorBenchmarkSectionProps) {
  const { locale, t } = useI18n();
  const isCompact = useCompactChart();
  const [hiddenSlugs, setHiddenSlugs] = useState<string[]>([]);

  const toggleCompany = (slug: string) => {
    setHiddenSlugs((prev) =>
      prev.includes(slug) ? prev.filter((item) => item !== slug) : [...prev, slug]
    );
  };

  const chartData = useMemo(() => {
    if (!data) return [];
    return data.timeline.map((pt) => ({
      period: pt.period,
      label: formatTimelineLabel(pt.period, locale),
      ...pt.values,
    }));
  }, [data, locale]);

  const availableYears = data?.available_years ?? [2021, 2022, 2023, 2024, 2025, 2026];
  const unit = data?.unit ?? (metric === "revenue" ? "usd_m" : "pct");

  return (
    <Card>
      <CardHeader className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <CardTitle>{t("competitors.benchmark.title", { startYear, endYear })}</CardTitle>
          <CardDescription className="mt-1">{t("competitors.benchmark.subtitle")}</CardDescription>
        </div>

        <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
          <div
            className="flex w-full max-w-full items-center gap-1 overflow-x-auto scrollbar-none rounded-md border bg-muted/40 p-1 sm:inline-flex sm:w-auto"
            role="group"
            aria-label={t("competitors.benchmark.metricLabel")}
          >
            {METRIC_OPTIONS.map((opt) => (
              <Button
                key={opt}
                type="button"
                size="sm"
                variant={metric === opt ? "default" : "ghost"}
                className="shrink-0"
                onClick={() => onMetricChange(opt)}
              >
                {t(`competitors.benchmark.metrics.${opt}`)}
              </Button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <label className="flex items-center gap-1">
              <span>{t("competitors.benchmark.startYear")}</span>
              <select
                aria-label={t("competitors.benchmark.startYear")}
                value={startYear}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  onStartYearChange(val);
                  if (val > endYear) onEndYearChange(val);
                }}
                className="h-9 sm:h-8 rounded-md border border-input bg-background px-2 text-base sm:text-xs text-foreground"
              >
                {availableYears.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-1">
              <span>{t("competitors.benchmark.endYear")}</span>
              <select
                aria-label={t("competitors.benchmark.endYear")}
                value={endYear}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  onEndYearChange(val);
                  if (val < startYear) onStartYearChange(val);
                }}
                className="h-9 sm:h-8 rounded-md border border-input bg-background px-2 text-base sm:text-xs text-foreground"
              >
                {availableYears.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {data && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-muted-foreground">
              {t("competitors.benchmark.toggleCompanyHint")}
            </span>
            {data.companies.map((comp) => {
              const hidden = hiddenSlugs.includes(comp.slug);
              return (
                <button
                  key={comp.slug}
                  type="button"
                  onClick={() => toggleCompany(comp.slug)}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium transition-opacity",
                    hidden ? "opacity-45 bg-muted/40" : "bg-background hover:bg-muted/40"
                  )}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: comp.brand_color }}
                  />
                  <span>{comp.name}</span>
                  {comp.is_primary && (
                    <Badge variant="default" className="px-1.5 py-0 text-[10px]">
                      {t("competitors.benchmark.primaryBadge")}
                    </Badge>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {isLoading ? (
          <div className="flex h-[320px] items-center justify-center text-sm text-muted-foreground">
            {t("competitors.states.loading")}
          </div>
        ) : chartData.length === 0 ? (
          <div className="flex h-[240px] items-center justify-center rounded-md border border-dashed text-sm text-muted-foreground">
            {t("competitors.states.empty")}
          </div>
        ) : (
          <div className="space-y-1.5">
            <p className="text-[11px] text-muted-foreground sm:hidden">
              {unit === "usd_m"
                ? t("competitors.benchmark.axis.usdM")
                : t("competitors.benchmark.axis.pct")}
            </p>
            <div className="h-[260px] sm:h-[340px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={chartData}
                  margin={
                    isCompact
                      ? { top: 8, right: 8, left: 0, bottom: 4 }
                      : { top: 10, right: 18, left: 4, bottom: 4 }
                  }
                >
                  <CartesianGrid {...CHART_GRID_PROPS} />
                  <XAxis
                    dataKey="label"
                    tick={CHART_TICK_SM}
                    axisLine={CHART_AXIS_LINE}
                    tickLine={CHART_AXIS_LINE}
                    minTickGap={24}
                  />
                  <YAxis
                    width={isCompact ? 42 : 60}
                    tick={isCompact ? CHART_TICK_SM : CHART_TICK_MD}
                    axisLine={CHART_AXIS_LINE}
                    tickLine={CHART_AXIS_LINE}
                    label={
                      isCompact
                        ? undefined
                        : {
                            value:
                              unit === "usd_m"
                                ? t("competitors.benchmark.axis.usdM")
                                : t("competitors.benchmark.axis.pct"),
                            angle: -90,
                            position: "insideLeft",
                            style: { fontSize: 11, fill: CHART_COLORS.axis },
                          }
                    }
                  />
                  <Tooltip
                    cursor={CHART_LINE_CURSOR}
                    wrapperStyle={CHART_TOOLTIP_WRAPPER_STYLE}
                    contentStyle={CHART_TOOLTIP_CONTENT_STYLE}
                    labelStyle={CHART_TOOLTIP_LABEL_STYLE}
                    itemStyle={CHART_TOOLTIP_ITEM_STYLE}
                    formatter={(value: number | string, name: string) => [
                      formatCompMetric(Number(value), unit, locale, t),
                      name,
                    ]}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  {(data?.companies ?? [])
                    .filter((c) => !hiddenSlugs.includes(c.slug))
                    .map((comp) => (
                      <Line
                        key={comp.slug}
                        type="monotone"
                        dataKey={comp.slug}
                        name={`${comp.name} (${comp.ticker})`}
                        stroke={comp.brand_color}
                        strokeWidth={comp.is_primary ? 3 : 2}
                        dot={false}
                        activeDot={makeActiveDot(comp.brand_color, 6)}
                      />
                    ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {data && data.latest_rankings.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Trophy className="h-4 w-4 text-amber-500" />
              <h4 className="text-sm font-semibold">
                {t("competitors.benchmark.rankingsTitle", { year: data.end_year })}
              </h4>
            </div>
            <div className="overflow-x-auto rounded-md border">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-2.5 py-2 sm:px-3 sm:py-2.5 text-left font-semibold whitespace-nowrap">
                      {t("competitors.benchmark.columns.rank")}
                    </th>
                    <th className="px-2.5 py-2 sm:px-3 sm:py-2.5 text-left font-semibold whitespace-nowrap">
                      {t("competitors.benchmark.columns.company")}
                    </th>
                    <th className="px-2.5 py-2 sm:px-3 sm:py-2.5 text-right font-semibold whitespace-nowrap">
                      {t("competitors.benchmark.columns.annualValue", { year: data.end_year })}
                    </th>
                    <th className="px-2.5 py-2 sm:px-3 sm:py-2.5 text-right font-semibold whitespace-nowrap">
                      {t("competitors.benchmark.columns.latestMonth")}
                    </th>
                    <th className="px-2.5 py-2 sm:px-3 sm:py-2.5 text-right font-semibold whitespace-nowrap">
                      {t("competitors.benchmark.columns.yoy")}
                    </th>
                    <th className="px-2.5 py-2 sm:px-3 sm:py-2.5 text-right font-semibold whitespace-nowrap">
                      {t("competitors.benchmark.columns.spanValue", {
                        startYear: data.start_year,
                        endYear: data.end_year,
                      })}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {data.latest_rankings.map((row) => {
                    const yoyPos = (row.yoy_delta_pct ?? 0) >= 0;
                    return (
                      <tr
                        key={row.company.slug}
                        className={cn(
                          "transition-colors hover:bg-muted/30",
                          row.company.is_primary && "bg-primary/5"
                        )}
                      >
                        <td className="px-2.5 py-2 sm:px-3 sm:py-2.5 font-bold tabular-nums">#{row.rank}</td>
                        <td className="px-2.5 py-2 sm:px-3 sm:py-2.5">
                          <div className="flex items-center gap-2 whitespace-nowrap">
                            <span
                              className="h-2.5 w-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: row.company.brand_color }}
                            />
                            <span className="font-medium">{row.company.name}</span>
                            <span className="text-xs font-mono text-muted-foreground">
                              {row.company.ticker}
                            </span>
                            {row.company.is_primary && (
                              <Badge variant="default" className="text-[10px]">
                                {t("competitors.benchmark.primaryBadge")}
                              </Badge>
                            )}
                          </div>
                        </td>
                        <td className="px-2.5 py-2 sm:px-3 sm:py-2.5 text-right font-semibold tabular-nums whitespace-nowrap">
                          {formatCompMetric(row.latest_value, unit, locale, t)}
                        </td>
                        <td className="px-2.5 py-2 sm:px-3 sm:py-2.5 text-right tabular-nums text-muted-foreground whitespace-nowrap">
                          {formatCompMetric(row.latest_month_value, unit, locale, t)}
                        </td>
                        <td className="px-2.5 py-2 sm:px-3 sm:py-2.5 text-right whitespace-nowrap">
                          {row.yoy_delta_pct !== null ? (
                            <Badge
                              variant={yoyPos ? "success" : "destructive"}
                              className="gap-0.5 tabular-nums"
                            >
                              {yoyPos ? (
                                <ArrowUpRight className="h-3 w-3" />
                              ) : (
                                <ArrowDownRight className="h-3 w-3" />
                              )}
                              {row.yoy_delta_pct > 0 ? "+" : ""}
                              {formatCompNumber(row.yoy_delta_pct, locale, 1)}%
                            </Badge>
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              {t("competitors.benchmark.noYoY")}
                            </span>
                          )}
                        </td>
                        <td className="px-2.5 py-2 sm:px-3 sm:py-2.5 text-right tabular-nums text-muted-foreground whitespace-nowrap">
                          {formatCompMetric(row.period_span_value, unit, locale, t)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
