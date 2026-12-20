import { useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useI18n } from "@/lib/i18n";
import { formatNumber, type FeatureImportanceItem } from "./types";

interface FeatureImportanceChartProps {
  items: FeatureImportanceItem[];
  brandColor: string;
}

export function FeatureImportanceChart({ items, brandColor }: FeatureImportanceChartProps) {
  const { locale, t } = useI18n();

  const data = useMemo(
    () =>
      items.slice(0, 8).map((item) => {
        const key = `forecasts.features.names.${item.feature}`;
        const translated = t(key);
        return {
          feature: item.feature,
          label: translated === key ? item.feature : translated,
          weightPct: Number((item.importance * 100).toFixed(1)),
        };
      }),
    [items, t]
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("forecasts.features.title")}</CardTitle>
        <CardDescription>{t("forecasts.features.subtitle")}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="h-[300px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              layout="vertical"
              margin={{ top: 4, right: 24, left: 16, bottom: 4 }}
            >
              <CartesianGrid strokeDasharray="3 3" className="stroke-border" opacity={0.5} />
              <XAxis
                type="number"
                tick={{ fontSize: 11 }}
                unit="%"
                className="fill-muted-foreground"
              />
              <YAxis
                type="category"
                dataKey="label"
                width={170}
                tick={{ fontSize: 11 }}
                className="fill-muted-foreground"
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "hsl(var(--card))",
                  borderColor: "hsl(var(--border))",
                  borderRadius: "0.5rem",
                  color: "hsl(var(--card-foreground))",
                }}
                formatter={(val: number | string) => [
                  `${formatNumber(Number(val), locale, 1)}%`,
                  t("forecasts.features.importanceLegend"),
                ]}
              />
              <Bar dataKey="weightPct" radius={[0, 4, 4, 0]}>
                {data.map((entry, idx) => (
                  <Cell
                    key={entry.feature}
                    fill={idx === 0 ? brandColor : idx < 3 ? "#0ea5e9" : "#64748b"}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
