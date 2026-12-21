import { useMemo, useState } from "react";
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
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
  CHART_COLORS,
  CHART_GRID_PROPS,
  CHART_TICK_MD,
  CHART_TOOLTIP_CONTENT_STYLE,
  CHART_TOOLTIP_ITEM_STYLE,
  CHART_TOOLTIP_LABEL_STYLE,
  makeActiveDot,
  makeStaticDot,
} from "@/lib/chart-theme";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import {
  formatNumber,
  formatPeriodMonth,
  formatSignedPct,
  statusBadgeVariant,
  type PlanActualPoint,
} from "./types";

interface PlanVsActualSectionProps {
  year: number;
  points: PlanActualPoint[];
  brandColor: string;
  onSelectPeriod: (year: number, quarter: number) => void;
}

type MetricView = "revenue" | "net_profit";

function statusBarColor(status: PlanActualPoint["status"], brandColor: string): string {
  if (status === "critical") return "#ef4444";
  if (status === "watch") return "#f59e0b";
  return brandColor;
}

export function PlanVsActualSection({
  year,
  points,
  brandColor,
  onSelectPeriod,
}: PlanVsActualSectionProps) {
  const { locale, t } = useI18n();
  const [metricView, setMetricView] = useState<MetricView>("revenue");

  const chartData = useMemo(
    () =>
      points.map((pt) => {
        const monthNum = Number(pt.period.split("-")[1] ?? 1);
        const quarter = Math.floor((monthNum - 1) / 3) + 1;
        const actual = metricView === "revenue" ? pt.revenue_actual : pt.net_profit_actual;
        const plan = metricView === "revenue" ? pt.revenue_plan : pt.net_profit_plan;
        const variancePct =
          metricView === "revenue"
            ? pt.variance_pct
            : plan !== 0
              ? Number((((actual - plan) / Math.abs(plan)) * 100).toFixed(2))
              : 0;
        return {
          ...pt,
          label: formatPeriodMonth(pt.period, locale),
          quarter,
          actual,
          plan,
          displayVariance: variancePct,
        };
      }),
    [points, metricView, locale]
  );

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <CardTitle>{t("dashboard.planVsActual.title", { year })}</CardTitle>
          <CardDescription className="mt-1">{t("dashboard.planVsActual.subtitle")}</CardDescription>
        </div>
        <div
          className="inline-flex items-center gap-1 rounded-md border bg-muted/40 p-1 self-start"
          role="group"
          aria-label={t("dashboard.controls.metricToggleLabel")}
        >
          <Button
            type="button"
            size="sm"
            variant={metricView === "revenue" ? "default" : "ghost"}
            onClick={() => setMetricView("revenue")}
          >
            {t("dashboard.controls.revenueView")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant={metricView === "net_profit" ? "default" : "ghost"}
            onClick={() => setMetricView("net_profit")}
          >
            {t("dashboard.controls.netProfitView")}
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        <div className="h-[310px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chartData} margin={{ top: 10, right: 16, left: 0, bottom: 4 }}>
              <CartesianGrid {...CHART_GRID_PROPS} />
              <XAxis
                dataKey="label"
                tick={CHART_TICK_MD}
                axisLine={CHART_AXIS_LINE}
                tickLine={CHART_AXIS_LINE}
              />
              <YAxis
                tick={CHART_TICK_MD}
                axisLine={CHART_AXIS_LINE}
                tickLine={CHART_AXIS_LINE}
                label={{
                  value: t("dashboard.units.usdMAxis"),
                  angle: -90,
                  position: "insideLeft",
                  style: { fontSize: 11, fill: CHART_COLORS.axis },
                }}
              />
              <Tooltip
                cursor={CHART_BAR_CURSOR}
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
                dataKey="actual"
                name={t("dashboard.planVsActual.actualLegend")}
                radius={[4, 4, 0, 0]}
                className="cursor-pointer"
                onClick={(entry) => {
                  const q = Number((entry as { quarter?: number })?.quarter);
                  if (Number.isFinite(q) && q >= 1 && q <= 4) {
                    onSelectPeriod(year, q);
                  }
                }}
              >
                {chartData.map((entry) => (
                  <Cell key={entry.period} fill={statusBarColor(entry.status, brandColor)} />
                ))}
              </Bar>
              <Line
                type="monotone"
                dataKey="plan"
                name={t("dashboard.planVsActual.planLegend")}
                stroke={CHART_COLORS.plan}
                strokeWidth={2.25}
                strokeDasharray="5 4"
                dot={makeStaticDot(CHART_COLORS.plan)}
                activeDot={makeActiveDot(CHART_COLORS.plan, 6)}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        <div className="space-y-2">
          <h4 className="text-sm font-semibold">{t("dashboard.planVsActual.tableTitle")}</h4>
          <div className="overflow-x-auto rounded-md border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-3 py-2.5 text-left font-semibold">
                    {t("dashboard.planVsActual.columns.period")}
                  </th>
                  <th className="px-3 py-2.5 text-right font-semibold">
                    {t("dashboard.planVsActual.columns.actual")}
                  </th>
                  <th className="px-3 py-2.5 text-right font-semibold">
                    {t("dashboard.planVsActual.columns.plan")}
                  </th>
                  <th className="px-3 py-2.5 text-right font-semibold">
                    {t("dashboard.planVsActual.columns.variance")}
                  </th>
                  <th className="px-3 py-2.5 text-right font-semibold">
                    {t("dashboard.planVsActual.columns.ebitdaMargin")}
                  </th>
                  <th className="px-3 py-2.5 text-right font-semibold">
                    {t("dashboard.planVsActual.columns.cashFlow")}
                  </th>
                  <th className="px-3 py-2.5 text-center font-semibold">
                    {t("dashboard.planVsActual.columns.status")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {chartData.map((row) => (
                  <tr
                    key={row.period}
                    onClick={() => onSelectPeriod(year, row.quarter)}
                    className="cursor-pointer transition-colors hover:bg-muted/40"
                  >
                    <td className="px-3 py-2 font-medium whitespace-nowrap">{row.label}</td>
                    <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap">
                      {t("dashboard.units.usdM", { value: formatNumber(row.actual, locale, 2) })}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums text-muted-foreground whitespace-nowrap">
                      {t("dashboard.units.usdM", { value: formatNumber(row.plan, locale, 2) })}
                    </td>
                    <td
                      className={cn(
                        "px-3 py-2 text-right font-semibold tabular-nums whitespace-nowrap",
                        row.displayVariance >= 0
                          ? "text-emerald-600 dark:text-emerald-400"
                          : row.displayVariance <= -5
                            ? "text-rose-600 dark:text-rose-400"
                            : "text-amber-600 dark:text-amber-400"
                      )}
                    >
                      {formatSignedPct(row.displayVariance, locale)}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap">
                      {t("dashboard.units.pct", { value: formatNumber(row.ebitda_margin_pct, locale, 1) })}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap">
                      {t("dashboard.units.usdM", { value: formatNumber(row.operating_cash_flow, locale, 2) })}
                    </td>
                    <td className="px-3 py-2 text-center whitespace-nowrap">
                      <Badge variant={statusBadgeVariant(row.status)}>
                        {t(`dashboard.status.${row.status}`)}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
