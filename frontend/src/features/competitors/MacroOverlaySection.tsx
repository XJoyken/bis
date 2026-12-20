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

        <div className="flex flex-wrap items-center gap-3">
          <label className="space-y-1 text-xs font-medium text-muted-foreground">
            <span className="block">{t("competitors.macro.seriesLabel")}</span>
            <select
              aria-label={t("competitors.macro.seriesLabel")}
              value={seriesCode}
              onChange={(e) => onSeriesChange(e.target.value as MacroSeriesCode)}
              className="h-9 rounded-md border border-input bg-background px-2.5 text-sm text-foreground"
            >
              {SERIES_OPTIONS.map((code) => (
                <option key={code} value={code}>
                  {t(`competitors.macro.seriesNames.${code}`)}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-xs font-medium text-muted-foreground">
            <span className="block">{t("competitors.macro.companyMetricLabel")}</span>
            <select
              aria-label={t("competitors.macro.companyMetricLabel")}
              value={companyMetric}
              onChange={(e) => onCompanyMetricChange(e.target.value as MacroCompanyMetric)}
              className="h-9 rounded-md border border-input bg-background px-2.5 text-sm text-foreground"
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
          <div className="h-[340px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartData} margin={{ top: 10, right: 20, left: 4, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" opacity={0.6} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11 }}
                  minTickGap={24}
                  className="fill-muted-foreground"
                />
                <YAxis
                  yAxisId="left"
                  tick={{ fontSize: 12 }}
                  className="fill-muted-foreground"
                  label={{
                    value: t(`competitors.macro.companyAxis.${companyMetric}`),
                    angle: -90,
                    position: "insideLeft",
                    style: { fontSize: 11, fill: "currentColor" },
                  }}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tick={{ fontSize: 12 }}
                  className="fill-muted-foreground"
                  label={{
                    value: localizedIndicator,
                    angle: 90,
                    position: "insideRight",
                    style: { fontSize: 11, fill: "currentColor" },
                  }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "hsl(var(--card))",
                    borderColor: "hsl(var(--border))",
                    borderRadius: "0.5rem",
                    color: "hsl(var(--card-foreground))",
                  }}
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
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="macro_value"
                  name={localizedIndicator}
                  stroke="#f59e0b"
                  strokeWidth={2.5}
                  dot={false}
                  activeDot={{ r: 5 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
