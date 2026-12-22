import { useMemo } from "react";
import { Activity, Database } from "lucide-react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Badge } from "@/components/ui/badge";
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
import {
  correlationBadgeVariant,
  formatCompMetric,
  formatCompNumber,
  formatTimelineLabel,
  type MacroCompanyMetric,
  type MacroOverlayResponse,
  type MacroSeriesCode,
} from "./types";

interface MacroOverlaySectionProps {
  data: MacroOverlayResponse | undefined;
  isLoading: boolean;
  seriesCode: MacroSeriesCode;
  companyMetric: MacroCompanyMetric;
  onSeriesChange: (code: MacroSeriesCode) => void;
  onCompanyMetricChange: (metric: MacroCompanyMetric) => void;
}

const SERIES_OPTIONS: MacroSeriesCode[] = ["CPI_YOY", "FED_FUNDS", "GDP_GROWTH", "INDPRO"];
const COMPANY_METRIC_OPTIONS: MacroCompanyMetric[] = ["revenue", "net_profit", "market_share_pct"];

export function MacroOverlaySection({
  data,
  isLoading,
  seriesCode,
  companyMetric,
  onSeriesChange,
  onCompanyMetricChange,
}: MacroOverlaySectionProps) {
  const { locale, t } = useI18n();
  const isCompact = useCompactChart();

  const chartData = useMemo(() => {
    if (!data) return [];
    return data.points.map((pt) => ({
      ...pt,
      label: formatTimelineLabel(pt.period, locale),
    }));
  }, [data, locale]);

  const companyName = data?.company.name ?? "";
  const brandColor = data?.company.brand_color ?? "#2563eb";
  const localizedIndicator = t(`competitors.macro.seriesNames.${seriesCode}`);
  const localizedMetric = t(`competitors.macro.companyMetrics.${companyMetric}`);

  const formattedR = data
    ? `${data.pearson_correlation > 0 ? "+" : ""}${formatCompNumber(data.pearson_correlation, locale, 2)}`
    : "0.00";

  return (
    <Card>
      <CardHeader className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle>{t("competitors.macro.title")}</CardTitle>
            {data && (
              <Badge variant="outline" className="gap-1 text-[11px]">
                <Database className="h-3 w-3" />
                {t("competitors.macro.sourceTag", { source: data.source })}
              </Badge>
            )}
          </div>
          <CardDescription>
            {t("competitors.macro.subtitle", { company: companyName || "—" })}
          </CardDescription>
        </div>

        <div className="grid w-full grid-cols-1 gap-2.5 sm:grid-cols-2 lg:w-auto">
          <label className="min-w-0 space-y-1 text-xs font-medium text-muted-foreground">
            <span className="block">{t("competitors.macro.seriesLabel")}</span>
            <select
              aria-label={t("competitors.macro.seriesLabel")}
              value={seriesCode}
              onChange={(e) => onSeriesChange(e.target.value as MacroSeriesCode)}
              className="h-9 w-full max-w-full rounded-md border border-input bg-background px-2.5 text-base sm:text-sm text-foreground"
            >
              {SERIES_OPTIONS.map((code) => (
                <option key={code} value={code}>
                  {t(`competitors.macro.seriesNames.${code}`)}
                </option>
              ))}
            </select>
          </label>

          <label className="min-w-0 space-y-1 text-xs font-medium text-muted-foreground">
            <span className="block">{t("competitors.macro.companyMetricLabel")}</span>
            <select
              aria-label={t("competitors.macro.companyMetricLabel")}
              value={companyMetric}
              onChange={(e) => onCompanyMetricChange(e.target.value as MacroCompanyMetric)}
              className="h-9 w-full max-w-full rounded-md border border-input bg-background px-2.5 text-base sm:text-sm text-foreground"
            >
              {COMPANY_METRIC_OPTIONS.map((m) => (
                <option key={m} value={m}>
                  {t(`competitors.macro.companyMetrics.${m}`)}
                </option>
              ))}
            </select>
          </label>
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        {data && (
          <div className="flex flex-col gap-3 rounded-lg border bg-muted/30 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400">
                <Activity className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold">
                    {t("competitors.macro.pearsonLabel")}:{" "}
                    <span className="font-mono text-base tabular-nums">{formattedR}</span>
                  </span>
                  <Badge variant={correlationBadgeVariant(data.correlation_strength)}>
                    {t(`competitors.macro.strength.${data.correlation_strength}`)}
                  </Badge>
                  <Badge variant="secondary" className="text-[11px] tabular-nums">
                    {t("competitors.macro.pointsCount", { count: data.points.length })}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  {t(`competitors.macro.interpretation.${data.correlation_strength}`, {
                    company: data.company.name,
                    metric: localizedMetric,
                    indicator: localizedIndicator,
                  })}
                </p>
              </div>
            </div>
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
            <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-muted-foreground sm:hidden">
              <span>{t(`competitors.macro.companyAxis.${companyMetric}`)}</span>
              <span>{localizedIndicator}</span>
            </div>
            <div className="h-[260px] sm:h-[340px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={chartData}
                  margin={
                    isCompact
                      ? { top: 8, right: 4, left: 0, bottom: 4 }
                      : { top: 10, right: 20, left: 4, bottom: 4 }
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
                    yAxisId="left"
                    width={isCompact ? 38 : 60}
                    tick={isCompact ? CHART_TICK_SM : CHART_TICK_MD}
                    axisLine={CHART_AXIS_LINE}
                    tickLine={CHART_AXIS_LINE}
                    label={
                      isCompact
                        ? undefined
                        : {
                            value: t(`competitors.macro.companyAxis.${companyMetric}`),
                            angle: -90,
                            position: "insideLeft",
                            style: { fontSize: 11, fill: CHART_COLORS.axis },
                          }
                    }
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    width={isCompact ? 36 : 60}
                    tick={isCompact ? CHART_TICK_SM : CHART_TICK_MD}
                    axisLine={CHART_AXIS_LINE}
                    tickLine={CHART_AXIS_LINE}
                    label={
                      isCompact
                        ? undefined
                        : {
                            value: localizedIndicator,
                            angle: 90,
                            position: "insideRight",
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
                    formatter={(value: number | string, name: string, item) => {
                      const isMacro = item?.dataKey === "macro_value";
                      const unit = isMacro ? (data?.unit ?? "%") : (data?.company_unit ?? "usd_m");
                      return [formatCompMetric(Number(value), unit, locale, t), name];
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Area
                    yAxisId="left"
                    type="monotone"
                    dataKey="company_value"
                    name={`${companyName} — ${localizedMetric}`}
                    stroke={brandColor}
                    fill={brandColor}
                    fillOpacity={0.16}
                    strokeWidth={2.5}
                    activeDot={makeActiveDot(brandColor, 6)}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="macro_value"
                    name={localizedIndicator}
                    stroke="#f59e0b"
                    strokeWidth={2.5}
                    dot={false}
                    activeDot={makeActiveDot("#f59e0b", 6)}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
