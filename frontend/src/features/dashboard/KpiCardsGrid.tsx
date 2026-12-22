import type React from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  Banknote,
  DollarSign,
  Package,
  Percent,
  PieChart,
  TrendingUp,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import {
  formatKpiValue,
  formatSignedPct,
  type KpiKey,
  type KpiMetricCard,
} from "./types";

const KPI_ICONS: Record<KpiKey, React.ComponentType<{ className?: string }>> = {
  revenue: DollarSign,
  net_profit: TrendingUp,
  ebitda_margin: Percent,
  operating_cash_flow: Banknote,
  sales_volume: Package,
  market_share_pct: PieChart,
};

const KPI_ICON_STYLES: Record<KpiKey, string> = {
  revenue: "bg-blue-500/12 text-blue-600 dark:text-blue-400",
  net_profit: "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400",
  ebitda_margin: "bg-violet-500/12 text-violet-600 dark:text-violet-400",
  operating_cash_flow: "bg-cyan-500/12 text-cyan-600 dark:text-cyan-400",
  sales_volume: "bg-amber-500/12 text-amber-600 dark:text-amber-400",
  market_share_pct: "bg-rose-500/12 text-rose-600 dark:text-rose-400",
};

interface KpiCardsGridProps {
  kpis: KpiMetricCard[];
}

export function KpiCardsGrid({ kpis }: KpiCardsGridProps) {
  const { locale, t } = useI18n();

  return (
    <section className="grid grid-cols-1 gap-3.5 sm:gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {kpis.map((kpi) => {
        const Icon = KPI_ICONS[kpi.key];
        const yoyPositive = (kpi.yoy_delta_pct ?? 0) >= 0;
        const momPositive = (kpi.mom_delta_pct ?? 0) >= 0;
        const planPositive = (kpi.plan_variance_pct ?? 0) >= 0;

        return (
          <Card key={kpi.key} className="transition-shadow hover:shadow-md">
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground truncate">
                    {t(`dashboard.kpis.${kpi.key}`)}
                  </p>
                  <p className="text-2xl font-bold tracking-tight tabular-nums">
                    {formatKpiValue(kpi.value, kpi.unit, locale, t)}
                  </p>
                </div>
                <div
                  className={cn(
                    "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg",
                    KPI_ICON_STYLES[kpi.key]
                  )}
                >
                  <Icon className="h-5 w-5" />
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                {kpi.yoy_delta_pct !== null ? (
                  <Badge variant={yoyPositive ? "success" : "destructive"} className="gap-1 tabular-nums">
                    {yoyPositive ? (
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    ) : (
                      <ArrowDownRight className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {formatSignedPct(kpi.yoy_delta_pct, locale)} {t("dashboard.kpis.yoy")}
                    </span>
                  </Badge>
                ) : (
                  <Badge variant="secondary" className="text-[11px]">
                    {t("dashboard.kpis.noPriorYear")}
                  </Badge>
                )}

                {kpi.mom_delta_pct !== null && (
                  <span
                    className={cn(
                      "inline-flex items-center gap-0.5 rounded-full border px-2 py-0.5 text-xs font-medium tabular-nums",
                      momPositive
                        ? "border-emerald-500/30 text-emerald-700 dark:text-emerald-300"
                        : "border-rose-500/30 text-rose-700 dark:text-rose-300"
                    )}
                  >
                    {formatSignedPct(kpi.mom_delta_pct, locale)} {t("dashboard.kpis.mom")}
                  </span>
                )}
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-t pt-2.5 text-xs text-muted-foreground">
                {kpi.plan_value !== null && kpi.plan_variance_pct !== null ? (
                  <>
                    <span className="truncate">
                      {t("dashboard.kpis.planTarget", {
                        value: formatKpiValue(kpi.plan_value, kpi.unit, locale, t),
                      })}
                    </span>
                    <span
                      className={cn(
                        "font-semibold tabular-nums shrink-0",
                        planPositive
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-rose-600 dark:text-rose-400"
                      )}
                    >
                      {formatSignedPct(kpi.plan_variance_pct, locale)} {t("dashboard.kpis.planVariance")}
                    </span>
                  </>
                ) : (
                  <span className="truncate">
                    {kpi.yoy_delta_pct !== null
                      ? t("dashboard.kpis.priorYear", {
                          value: formatKpiValue(kpi.previous_value, kpi.unit, locale, t),
                        })
                      : t("dashboard.kpis.noPriorYear")}
                  </span>
                )}
              </div>
            </CardContent>
          </Card>
        );
      })}
    </section>
  );
}
