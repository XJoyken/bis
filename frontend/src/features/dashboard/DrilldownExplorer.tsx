import { ChevronRight, Globe2, Layers, RotateCcw } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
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
  CHART_BAR_CURSOR,
  CHART_GRID_PROPS,
  CHART_TICK_MD,
  CHART_TICK_SM,
  CHART_TOOLTIP_CONTENT_STYLE,
  CHART_TOOLTIP_ITEM_STYLE,
  CHART_TOOLTIP_LABEL_STYLE,
  CHART_TOOLTIP_WRAPPER_STYLE,
  useCompactChart,
} from "@/lib/chart-theme";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import {
  formatNumber,
  formatPeriodMonth,
  formatSignedPct,
  statusBadgeVariant,
  translateProductLine,
  translateRegion,
  type DrilldownPoint,
  type DrilldownResponse,
  type Granularity,
} from "./types";

export interface DrilldownState {
  granularity: Granularity;
  year: number | null;
  quarter: number | null;
  region: string | null;
  productLine: string | null;
}

interface DrilldownExplorerProps {
  data: DrilldownResponse | undefined;
  isLoading: boolean;
  state: DrilldownState;
  brandColor: string;
  onChange: (next: DrilldownState) => void;
  onReset: () => void;
}

export function DrilldownExplorer({
  data,
  isLoading,
  state,
  brandColor,
  onChange,
  onReset,
}: DrilldownExplorerProps) {
  const { locale, t } = useI18n();
  const isCompact = useCompactChart();

  const isFiltered =
    state.granularity !== "year" ||
    state.year !== null ||
    state.quarter !== null ||
    state.region !== null ||
    state.productLine !== null;

  const chartData = (data?.series ?? []).map((pt) => ({
    ...pt,
    label:
      state.granularity === "month"
        ? formatPeriodMonth(pt.period, locale)
        : state.granularity === "quarter" && pt.quarter !== null
          ? `${pt.year} ${t("dashboard.drilldown.quarterLabel", { quarter: pt.quarter })}`
          : pt.period,
  }));

  const handleBarClick = (entry: DrilldownPoint | undefined) => {
    if (!entry) return;
    if (state.granularity === "year") {
      onChange({
        ...state,
        granularity: "quarter",
        year: entry.year,
        quarter: null,
      });
    } else if (state.granularity === "quarter" && entry.quarter !== null) {
      onChange({
        ...state,
        granularity: "month",
        year: entry.year,
        quarter: entry.quarter,
      });
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <CardTitle>{t("dashboard.drilldown.title")}</CardTitle>
          <CardDescription className="mt-1">{t("dashboard.drilldown.subtitle")}</CardDescription>
        </div>

        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <div
            className="flex max-w-full items-center gap-1 overflow-x-auto scrollbar-none rounded-md border bg-muted/40 p-1"
            role="group"
            aria-label={t("dashboard.drilldown.granularityLabel")}
          >
            {(["year", "quarter", "month"] as Granularity[]).map((g) => (
              <Button
                key={g}
                type="button"
                size="sm"
                variant={state.granularity === g ? "default" : "ghost"}
                className="shrink-0"
                onClick={() =>
                  onChange({
                    ...state,
                    granularity: g,
                    year: g === "year" ? null : state.year ?? data?.available_years.at(-1) ?? 2026,
                    quarter: g === "month" ? state.quarter : null,
                  })
                }
              >
                {t(`dashboard.drilldown.granularity.${g}`)}
              </Button>
            ))}
          </div>

          {isFiltered && (
            <Button type="button" variant="outline" size="sm" onClick={onReset}>
              <RotateCcw className="h-3.5 w-3.5" />
              {t("dashboard.drilldown.reset")}
            </Button>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        {/* Interactive Breadcrumb */}
        <nav
          aria-label={t("dashboard.drilldown.breadcrumbLabel")}
          className="flex flex-wrap items-center gap-1.5 rounded-md border bg-muted/30 px-3 py-2 text-xs"
        >
          <button
            type="button"
            onClick={onReset}
            className={cn(
              "font-semibold transition-colors hover:text-primary",
              !isFiltered ? "text-primary" : "text-muted-foreground"
            )}
          >
            {t("dashboard.drilldown.allYears")}
          </button>

          {state.year !== null && (
            <>
              <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...state,
                    granularity: "quarter",
                    quarter: null,
                  })
                }
                className={cn(
                  "font-semibold transition-colors hover:text-primary",
                  state.quarter === null && !state.region && !state.productLine
                    ? "text-primary"
                    : "text-muted-foreground"
                )}
              >
                {state.year}
              </button>
            </>
          )}

          {state.quarter !== null && (
            <>
              <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...state,
                    granularity: "month",
                  })
                }
                className="font-semibold text-primary"
              >
                {t("dashboard.drilldown.quarterLabel", { quarter: state.quarter })}
              </button>
            </>
          )}

          {state.region !== null && (
            <>
              <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
              <Badge
                variant="secondary"
                className="cursor-pointer"
                onClick={() => onChange({ ...state, region: null })}
              >
                {translateRegion(state.region, t)} ×
              </Badge>
            </>
          )}

          {state.productLine !== null && (
            <>
              <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
              <Badge
                variant="secondary"
                className="cursor-pointer"
                onClick={() => onChange({ ...state, productLine: null })}
              >
                {translateProductLine(state.productLine, t)} ×
              </Badge>
            </>
          )}
        </nav>

        {/* Filter Controls */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="min-w-0 space-y-1 text-xs font-medium text-muted-foreground">
            <span>{t("dashboard.drilldown.filters.year")}</span>
            <select
              aria-label={t("dashboard.drilldown.filters.year")}
              value={state.year ?? ""}
              onChange={(e) => {
                const nextYear = e.target.value ? Number(e.target.value) : null;
                onChange({
                  ...state,
                  year: nextYear,
                  granularity: nextYear === null ? "year" : state.granularity === "year" ? "quarter" : state.granularity,
                  quarter: nextYear === null ? null : state.quarter,
                });
              }}
              className="h-9 w-full min-w-0 rounded-md border border-input bg-background px-2.5 text-base sm:text-sm text-foreground"
            >
              <option value="">{t("dashboard.drilldown.filters.all")}</option>
              {(data?.available_years ?? []).map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          </label>

          <label className="min-w-0 space-y-1 text-xs font-medium text-muted-foreground">
            <span>{t("dashboard.drilldown.filters.quarter")}</span>
            <select
              aria-label={t("dashboard.drilldown.filters.quarter")}
              value={state.quarter ?? ""}
              onChange={(e) => {
                const nextQ = e.target.value ? Number(e.target.value) : null;
                onChange({
                  ...state,
                  quarter: nextQ,
                  year: nextQ !== null && state.year === null ? (data?.available_years.at(-1) ?? 2026) : state.year,
                  granularity: nextQ !== null ? "month" : state.granularity,
                });
              }}
              className="h-9 w-full min-w-0 rounded-md border border-input bg-background px-2.5 text-base sm:text-sm text-foreground"
            >
              <option value="">{t("dashboard.drilldown.filters.all")}</option>
              {[1, 2, 3, 4].map((q) => (
                <option key={q} value={q}>
                  {t("dashboard.drilldown.quarterLabel", { quarter: q })}
                </option>
              ))}
            </select>
          </label>

          <label className="min-w-0 space-y-1 text-xs font-medium text-muted-foreground">
            <span>{t("dashboard.drilldown.filters.region")}</span>
            <select
              aria-label={t("dashboard.drilldown.filters.region")}
              value={state.region ?? ""}
              onChange={(e) => onChange({ ...state, region: e.target.value || null })}
              className="h-9 w-full min-w-0 rounded-md border border-input bg-background px-2.5 text-base sm:text-sm text-foreground"
            >
              <option value="">{t("dashboard.drilldown.filters.all")}</option>
              {(data?.available_regions ?? []).map((reg) => (
                <option key={reg} value={reg}>
                  {translateRegion(reg, t)}
                </option>
              ))}
            </select>
          </label>

          <label className="min-w-0 space-y-1 text-xs font-medium text-muted-foreground">
            <span>{t("dashboard.drilldown.filters.productLine")}</span>
            <select
              aria-label={t("dashboard.drilldown.filters.productLine")}
              value={state.productLine ?? ""}
              onChange={(e) => onChange({ ...state, productLine: e.target.value || null })}
              className="h-9 w-full min-w-0 rounded-md border border-input bg-background px-2.5 text-base sm:text-sm text-foreground"
            >
              <option value="">{t("dashboard.drilldown.filters.all")}</option>
              {(data?.available_product_lines ?? []).map((prod) => (
                <option key={prod} value={prod}>
                  {translateProductLine(prod, t)}
                </option>
              ))}
            </select>
          </label>
        </div>

        <p className="text-xs text-muted-foreground">{t("dashboard.drilldown.clickHint")}</p>

        {/* Main Drill-Down Bar Chart */}
        {isLoading ? (
          <div className="flex h-[280px] items-center justify-center text-sm text-muted-foreground">
            {t("dashboard.states.loading")}
          </div>
        ) : chartData.length === 0 ? (
          <div className="flex h-[220px] items-center justify-center rounded-md border border-dashed text-sm text-muted-foreground">
            {t("dashboard.states.empty")}
          </div>
        ) : (
          <div className="h-[250px] sm:h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                margin={
                  isCompact
                    ? { top: 8, right: 8, left: 0, bottom: 4 }
                    : { top: 8, right: 16, left: 0, bottom: 4 }
                }
              >
                <CartesianGrid {...CHART_GRID_PROPS} />
                <XAxis
                  dataKey="label"
                  minTickGap={18}
                  tick={isCompact ? CHART_TICK_SM : CHART_TICK_MD}
                  axisLine={CHART_AXIS_LINE}
                  tickLine={CHART_AXIS_LINE}
                />
                <YAxis
                  width={isCompact ? 42 : 60}
                  tick={isCompact ? CHART_TICK_SM : CHART_TICK_MD}
                  axisLine={CHART_AXIS_LINE}
                  tickLine={CHART_AXIS_LINE}
                />
                <Tooltip
                  cursor={CHART_BAR_CURSOR}
                  wrapperStyle={CHART_TOOLTIP_WRAPPER_STYLE}
                  contentStyle={CHART_TOOLTIP_CONTENT_STYLE}
                  labelStyle={CHART_TOOLTIP_LABEL_STYLE}
                  itemStyle={CHART_TOOLTIP_ITEM_STYLE}
                  formatter={(value: number | string, name: string) => [
                    t("dashboard.units.usdM", { value: formatNumber(Number(value), locale, 2) }),
                    name,
                  ]}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar
                  dataKey="revenue_actual"
                  name={t("dashboard.drilldown.chart.actualSeries")}
                  fill={brandColor}
                  radius={[4, 4, 0, 0]}
                  className={state.granularity !== "month" ? "cursor-pointer" : undefined}
                  onClick={(entry) => handleBarClick(entry as unknown as DrilldownPoint)}
                />
                <Bar
                  dataKey="revenue_plan"
                  name={t("dashboard.drilldown.chart.planSeries")}
                  fill="#94a3b8"
                  radius={[4, 4, 0, 0]}
                  className={state.granularity !== "month" ? "cursor-pointer" : undefined}
                  onClick={(entry) => handleBarClick(entry as unknown as DrilldownPoint)}
                />
                <Bar
                  dataKey="net_profit_actual"
                  name={t("dashboard.drilldown.chart.profitSeries")}
                  fill="#10b981"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Segment Breakdown Cards */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* Regions */}
          <div className="rounded-lg border p-3.5 sm:p-4 space-y-3 min-w-0">
            <div className="flex items-center gap-2">
              <Globe2 className="h-4 w-4 text-primary" />
              <div>
                <h4 className="text-sm font-semibold">{t("dashboard.drilldown.regionsTitle")}</h4>
                <p className="text-xs text-muted-foreground">{t("dashboard.drilldown.regionsSubtitle")}</p>
              </div>
            </div>
            <div className="space-y-2.5">
              {(data?.breakdown_by_region ?? []).map((seg) => {
                const active = state.region === seg.name;
                return (
                  <button
                    key={seg.name}
                    type="button"
                    onClick={() => onChange({ ...state, region: active ? null : seg.name })}
                    className={cn(
                      "w-full rounded-md border p-3 text-left transition-colors",
                      active ? "border-primary bg-primary/5" : "hover:bg-muted/40"
                    )}
                  >
                    <div className="flex flex-col gap-1.5 min-[420px]:flex-row min-[420px]:items-center min-[420px]:justify-between">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-medium text-sm break-words min-[420px]:truncate">
                          {translateRegion(seg.name, t)}
                        </span>
                        {active && (
                          <Badge variant="default" className="text-[10px] shrink-0">
                            {t("dashboard.drilldown.activeFilterBadge")}
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-sm font-semibold tabular-nums">
                          {t("dashboard.units.usdM", { value: formatNumber(seg.revenue_actual, locale, 1) })}
                        </span>
                        <Badge variant={statusBadgeVariant(seg.status)} className="tabular-nums">
                          {formatSignedPct(seg.variance_pct, locale)}
                        </Badge>
                      </div>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${Math.min(100, Math.max(2, seg.share_of_revenue_pct))}%`,
                          backgroundColor: brandColor,
                        }}
                      />
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground tabular-nums">
                      <span>
                        {t("dashboard.drilldown.chart.shareLabel", {
                          value: formatNumber(seg.share_of_revenue_pct, locale, 1),
                        })}
                      </span>
                      <span>
                        {t("dashboard.drilldown.marginLabel", {
                          value: formatNumber(seg.ebitda_margin_pct, locale, 1),
                        })}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Product Lines */}
          <div className="rounded-lg border p-3.5 sm:p-4 space-y-3 min-w-0">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-primary" />
              <div>
                <h4 className="text-sm font-semibold">{t("dashboard.drilldown.productsTitle")}</h4>
                <p className="text-xs text-muted-foreground">{t("dashboard.drilldown.productsSubtitle")}</p>
              </div>
            </div>
            <div className="space-y-2.5">
              {(data?.breakdown_by_product ?? []).map((seg) => {
                const active = state.productLine === seg.name;
                return (
                  <button
                    key={seg.name}
                    type="button"
                    onClick={() => onChange({ ...state, productLine: active ? null : seg.name })}
                    className={cn(
                      "w-full rounded-md border p-3 text-left transition-colors",
                      active ? "border-primary bg-primary/5" : "hover:bg-muted/40"
                    )}
                  >
                    <div className="flex flex-col gap-1.5 min-[420px]:flex-row min-[420px]:items-center min-[420px]:justify-between">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-medium text-sm break-words min-[420px]:truncate">
                          {translateProductLine(seg.name, t)}
                        </span>
                        {active && (
                          <Badge variant="default" className="text-[10px] shrink-0">
                            {t("dashboard.drilldown.activeFilterBadge")}
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-sm font-semibold tabular-nums">
                          {t("dashboard.units.usdM", { value: formatNumber(seg.revenue_actual, locale, 1) })}
                        </span>
                        <Badge variant={statusBadgeVariant(seg.status)} className="tabular-nums">
                          {formatSignedPct(seg.variance_pct, locale)}
                        </Badge>
                      </div>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all"
                        style={{
                          width: `${Math.min(100, Math.max(2, seg.share_of_revenue_pct))}%`,
                        }}
                      />
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground tabular-nums">
                      <span>
                        {t("dashboard.drilldown.chart.shareLabel", {
                          value: formatNumber(seg.share_of_revenue_pct, locale, 1),
                        })}
                      </span>
                      <span>
                        {t("dashboard.drilldown.marginLabel", {
                          value: formatNumber(seg.ebitda_margin_pct, locale, 1),
                        })}{" "}
                        ·{" "}
                        {t("dashboard.drilldown.volumeLabel", {
                          value: formatNumber(seg.sales_volume, locale, 0),
                        })}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
