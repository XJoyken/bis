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
        <div className="inline-flex items-center gap-1 rounded-md border bg-muted/40 p-1 self-start">
          <Button
            type="button"
            size="sm"
            variant={metric === "revenue" ? "default" : "ghost"}
            onClick={() => setMetric("revenue")}
          >
            {t("scenarios.chart.metricRevenue")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant={metric === "net_profit" ? "default" : "ghost"}
            onClick={() => setMetric("net_profit")}
          >
            {t("scenarios.chart.metricProfit")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant={metric === "cash_flow" ? "default" : "ghost"}
            onClick={() => setMetric("cash_flow")}
          >
            {t("scenarios.chart.metricCash")}
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="h-[300px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-border" opacity={0.6} />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} className="fill-muted-foreground" />
              <YAxis tick={{ fontSize: 11 }} className="fill-muted-foreground" />
              <Tooltip
                contentStyle={{
                  backgroundColor: "hsl(var(--card))",
                  borderColor: "hsl(var(--border))",
                  borderRadius: "0.5rem",
                  color: "hsl(var(--card-foreground))",
                }}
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
              />
              <Line
                type="monotone"
                dataKey="baseline"
                name={t("scenarios.chart.baselineLegend")}
                stroke="#64748b"
                strokeWidth={2}
                strokeDasharray="5 4"
                dot={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
