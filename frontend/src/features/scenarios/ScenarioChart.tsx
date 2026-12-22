import { useMemo, useState } from "react";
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

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  CHART_AXIS_LINE,
  CHART_COLORS,
  CHART_GRID_PROPS,
  CHART_LINE_CURSOR,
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
  formatMonthShort,
  formatScenarioNumber,
  type ScenarioMonthlyPoint,
} from "./types";

interface ScenarioChartProps {
  points: ScenarioMonthlyPoint[];
  brandColor: string;
}

type ChartMetric = "revenue" | "net_profit" | "cash_flow";

export function ScenarioChart({ points, brandColor }: ScenarioChartProps) {
  const { locale, t } = useI18n();
  const isCompact = useCompactChart();
  const [metric, setMetric] = useState<ChartMetric>("net_profit");

  const data = useMemo(
    () =>
      points.map((pt) => {
        const baseline =
          metric === "revenue"
            ? pt.baseline_revenue
            : metric === "net_profit"
              ? pt.baseline_net_profit
              : pt.baseline_cash_flow;
        const projected =
          metric === "revenue"
            ? pt.projected_revenue
            : metric === "net_profit"
              ? pt.projected_net_profit
              : pt.projected_cash_flow;
        return {
          period: pt.period,
          label: formatMonthShort(pt.period, locale),
          baseline,
          projected,
        };
      }),
    [points, metric, locale]
  );

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <CardTitle>{t("scenarios.chart.title")}</CardTitle>
          <CardDescription className="mt-1">{t("scenarios.chart.subtitle")}</CardDescription>
        </div>
        <div className="flex w-full max-w-full items-center gap-1 overflow-x-auto scrollbar-none rounded-md border bg-muted/40 p-1 sm:inline-flex sm:w-auto sm:self-start">
          <Button
            type="button"
            size="sm"
            variant={metric === "revenue" ? "default" : "ghost"}
            className="shrink-0"
            onClick={() => setMetric("revenue")}
          >
            {t("scenarios.chart.metricRevenue")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant={metric === "net_profit" ? "default" : "ghost"}
            className="shrink-0"
            onClick={() => setMetric("net_profit")}
          >
            {t("scenarios.chart.metricProfit")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant={metric === "cash_flow" ? "default" : "ghost"}
            className="shrink-0"
            onClick={() => setMetric("cash_flow")}
          >
            {t("scenarios.chart.metricCash")}
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="h-[250px] w-full sm:h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={data}
              margin={
                isCompact
                  ? { top: 8, right: 8, left: 0, bottom: 4 }
                  : { top: 8, right: 16, left: 0, bottom: 4 }
              }
            >
              <CartesianGrid {...CHART_GRID_PROPS} />
              <XAxis
                dataKey="label"
                tick={CHART_TICK_SM}
                axisLine={CHART_AXIS_LINE}
                tickLine={CHART_AXIS_LINE}
                minTickGap={18}
              />
              <YAxis
                width={isCompact ? 40 : 56}
                tick={CHART_TICK_SM}
                axisLine={CHART_AXIS_LINE}
                tickLine={CHART_AXIS_LINE}
              />
              <Tooltip
                cursor={CHART_LINE_CURSOR}
                wrapperStyle={CHART_TOOLTIP_WRAPPER_STYLE}
                contentStyle={CHART_TOOLTIP_CONTENT_STYLE}
                labelStyle={CHART_TOOLTIP_LABEL_STYLE}
                itemStyle={CHART_TOOLTIP_ITEM_STYLE}
                formatter={(value: number | string, name: string) => [
                  t("scenarios.units.usdM", {
                    value: formatScenarioNumber(Number(value), locale, 2),
                  }),
                  name,
                ]}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Area
                type="monotone"
                dataKey="projected"
                name={t("scenarios.chart.projectedLegend")}
                stroke={brandColor}
                fill={brandColor}
                fillOpacity={0.16}
                strokeWidth={2.5}
                activeDot={makeActiveDot(brandColor, 6)}
              />
              <Line
                type="monotone"
                dataKey="baseline"
                name={t("scenarios.chart.baselineLegend")}
                stroke={CHART_COLORS.baseline}
                strokeWidth={2}
                strokeDasharray="5 4"
                dot={false}
                activeDot={makeActiveDot(CHART_COLORS.baseline, 6)}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
