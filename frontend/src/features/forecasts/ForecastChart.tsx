import { useMemo } from "react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  CHART_AXIS_LINE,
  CHART_COLORS,
  CHART_GRID_PROPS,
  CHART_LINE_CURSOR,
  CHART_TICK_SM,
  CHART_TOOLTIP_WRAPPER_STYLE,
  makeActiveDot,
  makeStaticDot,
  useCompactChart,
} from "@/lib/chart-theme";
import { useI18n } from "@/lib/i18n";
import {
  formatMetricValue,
  formatPeriodLabel,
  type ForecastRunResponse,
  type TargetMetric,
} from "./types";

interface ForecastChartProps {
  run: ForecastRunResponse;
  brandColor: string;
}

interface ChartDatum {
  period: string;
  label: string;
  actual: number | null;
  backtest: number | null;
  forecast: number | null;
  ci_base: number | null;
  ci_spread: number | null;
  lower_ci: number | null;
  upper_ci: number | null;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: ChartDatum }>;
  metric: TargetMetric;
}

function ForecastTooltip({ active, payload, metric }: CustomTooltipProps) {
  const { locale, t } = useI18n();
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0].payload;

  return (
    <div className="max-w-[260px] rounded-lg border bg-card p-3 text-xs text-card-foreground shadow-md space-y-1.5">
      <div className="font-semibold text-foreground">{row.label}</div>
      {row.actual !== null && (
        <div className="flex items-center justify-between gap-4">
          <span className="text-muted-foreground">{t("forecasts.chart.actualLegend")}</span>
          <span className="font-semibold tabular-nums">
            {formatMetricValue(row.actual, metric, locale, t)}
          </span>
        </div>
      )}
      {row.backtest !== null && (
        <div className="flex items-center justify-between gap-4">
          <span className="text-violet-600 dark:text-violet-400">
            {t("forecasts.chart.backtestLegend")}
          </span>
          <span className="font-semibold tabular-nums">
            {formatMetricValue(row.backtest, metric, locale, t)}
          </span>
        </div>
      )}
      {row.forecast !== null && (
        <div className="flex items-center justify-between gap-4">
          <span className="text-emerald-600 dark:text-emerald-400">
            {t("forecasts.chart.forecastLegend")}
          </span>
          <span className="font-semibold tabular-nums">
            {formatMetricValue(row.forecast, metric, locale, t)}
          </span>
        </div>
      )}
      {row.lower_ci !== null && row.upper_ci !== null && (
        <div className="border-t pt-1 text-[11px] text-muted-foreground space-y-0.5">
          <div className="flex items-center justify-between gap-4">
            <span>{t("forecasts.chart.upperCi")}</span>
            <span className="tabular-nums">
              {formatMetricValue(row.upper_ci, metric, locale, t)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span>{t("forecasts.chart.lowerCi")}</span>
            <span className="tabular-nums">
              {formatMetricValue(row.lower_ci, metric, locale, t)}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

export function ForecastChart({ run, brandColor }: ForecastChartProps) {
  const { locale, t } = useI18n();
  const isCompact = useCompactChart();

  const { chartData, splitLabel } = useMemo(() => {
    const recentHist = run.historical_points.slice(-30);
    const points: ChartDatum[] = recentHist.map((pt) => ({
      period: pt.period,
      label: formatPeriodLabel(pt.period, locale),
      actual: pt.actual,
      backtest: pt.backtest_pred,
      forecast: null,
      ci_base: null,
      ci_spread: null,
      lower_ci: null,
      upper_ci: null,
    }));

    // Connect forecast curve seamlessly from the final actual point
    const lastHist = points[points.length - 1];
    const boundaryLabel = lastHist?.label ?? "";
    if (lastHist && lastHist.actual !== null) {
      lastHist.forecast = lastHist.actual;
      lastHist.ci_base = lastHist.actual;
      lastHist.ci_spread = 0;
      lastHist.lower_ci = lastHist.actual;
      lastHist.upper_ci = lastHist.actual;
    }

    for (const fp of run.forecast_points) {
      points.push({
        period: fp.period,
        label: formatPeriodLabel(fp.period, locale),
        actual: null,
        backtest: null,
        forecast: fp.point_pred,
        ci_base: fp.lower_ci,
        ci_spread: Math.max(0, Number((fp.upper_ci - fp.lower_ci).toFixed(4))),
        lower_ci: fp.lower_ci,
        upper_ci: fp.upper_ci,
      });
    }

    return { chartData: points, splitLabel: boundaryLabel };
  }, [run, locale]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("forecasts.chart.title")}</CardTitle>
        <CardDescription>{t("forecasts.chart.subtitle")}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="h-[260px] w-full sm:h-[340px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={chartData}
              margin={
                isCompact
                  ? { top: 8, right: 8, left: 0, bottom: 4 }
                  : { top: 10, right: 20, left: 4, bottom: 8 }
              }
            >
              <CartesianGrid {...CHART_GRID_PROPS} />
              <XAxis
                dataKey="label"
                tick={CHART_TICK_SM}
                axisLine={CHART_AXIS_LINE}
                tickLine={CHART_AXIS_LINE}
                interval="preserveStartEnd"
                minTickGap={22}
              />
              <YAxis
                width={isCompact ? 40 : 56}
                tick={CHART_TICK_SM}
                axisLine={CHART_AXIS_LINE}
                tickLine={CHART_AXIS_LINE}
                domain={["auto", "auto"]}
              />
              <Tooltip
                cursor={CHART_LINE_CURSOR}
                wrapperStyle={CHART_TOOLTIP_WRAPPER_STYLE}
                content={<ForecastTooltip metric={run.target_metric} />}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              {splitLabel && (
                <ReferenceLine
                  x={splitLabel}
                  stroke={CHART_COLORS.baseline}
                  strokeDasharray="4 4"
                  strokeWidth={1.25}
                />
              )}
              <Area
                type="monotone"
                dataKey="ci_base"
                stackId="confidence"
                stroke="none"
                fill="transparent"
                legendType="none"
                isAnimationActive={false}
              />
              <Area
                type="monotone"
                dataKey="ci_spread"
                stackId="confidence"
                name={t("forecasts.chart.ciBandLegend")}
                stroke="none"
                fill="#10b981"
                fillOpacity={0.2}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="actual"
                name={t("forecasts.chart.actualLegend")}
                stroke={brandColor}
                strokeWidth={2.5}
                dot={false}
                activeDot={makeActiveDot(brandColor, 6)}
                connectNulls={false}
              />
              <Line
                type="monotone"
                dataKey="backtest"
                name={t("forecasts.chart.backtestLegend")}
                stroke="#8b5cf6"
                strokeWidth={2}
                strokeDasharray="5 4"
                dot={false}
                activeDot={makeActiveDot("#8b5cf6", 5)}
                connectNulls={false}
              />
              <Line
                type="monotone"
                dataKey="forecast"
                name={t("forecasts.chart.forecastLegend")}
                stroke="#10b981"
                strokeWidth={2.75}
                dot={makeStaticDot("#10b981")}
                activeDot={makeActiveDot("#10b981", 6)}
                connectNulls={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
