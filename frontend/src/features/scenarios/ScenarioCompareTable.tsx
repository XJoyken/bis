import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import {
  formatScenarioNumber,
  formatSigned,
  riskBadgeVariant,
  type ScenarioResponse,
} from "./types";

interface ScenarioCompareTableProps {
  scenarioA: ScenarioResponse | null;
  scenarioB: ScenarioResponse | null;
}

export function ScenarioCompareTable({ scenarioA, scenarioB }: ScenarioCompareTableProps) {
  const { locale, t } = useI18n();

  if (!scenarioA || !scenarioB) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{t("scenarios.saved.compareTitle")}</CardTitle>
          <CardDescription>{t("scenarios.saved.compareHint")}</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const rows: Array<{
    key: string;
    label: string;
    valA: string;
    valB: string;
    diff: number;
    diffText: string;
    higherIsBetter?: boolean;
  }> = [
    {
      key: "revenue",
      label: t("scenarios.kpis.revenue"),
      valA: t("scenarios.units.usdM", {
        value: formatScenarioNumber(scenarioA.projected_totals.revenue, locale, 1),
      }),
      valB: t("scenarios.units.usdM", {
        value: formatScenarioNumber(scenarioB.projected_totals.revenue, locale, 1),
      }),
      diff: scenarioB.projected_totals.revenue - scenarioA.projected_totals.revenue,
      diffText: t("scenarios.units.usdM", {
        value: formatSigned(
          scenarioB.projected_totals.revenue - scenarioA.projected_totals.revenue,
          locale,
          1
        ),
      }),
      higherIsBetter: true,
    },
    {
      key: "net_profit",
      label: t("scenarios.kpis.netProfit"),
      valA: t("scenarios.units.usdM", {
        value: formatScenarioNumber(scenarioA.projected_totals.net_profit, locale, 1),
      }),
      valB: t("scenarios.units.usdM", {
        value: formatScenarioNumber(scenarioB.projected_totals.net_profit, locale, 1),
      }),
      diff: scenarioB.projected_totals.net_profit - scenarioA.projected_totals.net_profit,
      diffText: t("scenarios.units.usdM", {
        value: formatSigned(
          scenarioB.projected_totals.net_profit - scenarioA.projected_totals.net_profit,
          locale,
          1
        ),
      }),
      higherIsBetter: true,
    },
    {
      key: "cash_flow",
      label: t("scenarios.kpis.cashFlow"),
      valA: t("scenarios.units.usdM", {
        value: formatScenarioNumber(scenarioA.projected_totals.cash_flow, locale, 1),
      }),
      valB: t("scenarios.units.usdM", {
        value: formatScenarioNumber(scenarioB.projected_totals.cash_flow, locale, 1),
      }),
      diff: scenarioB.projected_totals.cash_flow - scenarioA.projected_totals.cash_flow,
      diffText: t("scenarios.units.usdM", {
        value: formatSigned(
          scenarioB.projected_totals.cash_flow - scenarioA.projected_totals.cash_flow,
          locale,
          1
        ),
      }),
      higherIsBetter: true,
    },
    {
      key: "market_share_pct",
      label: t("scenarios.kpis.marketShare"),
      valA: t("scenarios.units.pct", {
        value: formatScenarioNumber(scenarioA.projected_totals.market_share_pct, locale, 1),
      }),
      valB: t("scenarios.units.pct", {
        value: formatScenarioNumber(scenarioB.projected_totals.market_share_pct, locale, 1),
      }),
      diff:
        scenarioB.projected_totals.market_share_pct -
        scenarioA.projected_totals.market_share_pct,
      diffText: t("scenarios.units.pp", {
        value: formatSigned(
          scenarioB.projected_totals.market_share_pct -
            scenarioA.projected_totals.market_share_pct,
          locale,
          2
        ),
      }),
      higherIsBetter: true,
    },
    {
      key: "price_change_pct",
      label: t("scenarios.levers.price_change_pct"),
      valA: t("scenarios.units.pct", {
        value: formatSigned(scenarioA.price_change_pct, locale, 1),
      }),
      valB: t("scenarios.units.pct", {
        value: formatSigned(scenarioB.price_change_pct, locale, 1),
      }),
      diff: scenarioB.price_change_pct - scenarioA.price_change_pct,
      diffText: t("scenarios.units.pp", {
        value: formatSigned(scenarioB.price_change_pct - scenarioA.price_change_pct, locale, 1),
      }),
    },
    {
      key: "cost_efficiency_pct",
      label: t("scenarios.levers.cost_efficiency_pct"),
      valA: t("scenarios.units.pct", {
        value: formatSigned(scenarioA.cost_efficiency_pct, locale, 1),
      }),
      valB: t("scenarios.units.pct", {
        value: formatSigned(scenarioB.cost_efficiency_pct, locale, 1),
      }),
      diff: scenarioB.cost_efficiency_pct - scenarioA.cost_efficiency_pct,
      diffText: t("scenarios.units.pp", {
        value: formatSigned(
          scenarioB.cost_efficiency_pct - scenarioA.cost_efficiency_pct,
          locale,
          1
        ),
      }),
    },
    {
      key: "rate_shock_bps",
      label: t("scenarios.levers.rate_shock_bps"),
      valA: t("scenarios.units.bps", {
        value: formatSigned(scenarioA.rate_shock_bps, locale, 0),
      }),
      valB: t("scenarios.units.bps", {
        value: formatSigned(scenarioB.rate_shock_bps, locale, 0),
      }),
      diff: scenarioB.rate_shock_bps - scenarioA.rate_shock_bps,
      diffText: t("scenarios.units.bps", {
        value: formatSigned(scenarioB.rate_shock_bps - scenarioA.rate_shock_bps, locale, 0),
      }),
    },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("scenarios.saved.compareTitle")}</CardTitle>
        <CardDescription>
          {t("scenarios.saved.comparePair", { a: scenarioA.name, b: scenarioB.name })}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto rounded-md border">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="sticky left-0 z-10 bg-muted/95 px-2.5 py-2 text-left font-semibold whitespace-nowrap sm:px-3">
                  {t("scenarios.saved.columns.metric")}
                </th>
                <th className="px-2.5 py-2 text-right font-semibold whitespace-nowrap sm:px-3">
                  {scenarioA.name}
                </th>
                <th className="px-2.5 py-2 text-right font-semibold whitespace-nowrap sm:px-3">
                  {scenarioB.name}
                </th>
                <th className="px-2.5 py-2 text-right font-semibold whitespace-nowrap sm:px-3">
                  {t("scenarios.saved.columns.diff")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((row) => (
                <tr key={row.key} className="hover:bg-muted/30">
                  <td className="sticky left-0 z-10 bg-card px-2.5 py-2 font-medium sm:px-3">
                    {row.label}
                  </td>
                  <td className="px-2.5 py-2 text-right tabular-nums whitespace-nowrap sm:px-3">
                    {row.valA}
                  </td>
                  <td className="px-2.5 py-2 text-right tabular-nums whitespace-nowrap sm:px-3">
                    {row.valB}
                  </td>
                  <td
                    className={cn(
                      "px-2.5 py-2 text-right font-semibold tabular-nums whitespace-nowrap sm:px-3",
                      row.higherIsBetter
                        ? row.diff > 0
                          ? "text-emerald-600 dark:text-emerald-400"
                          : row.diff < 0
                            ? "text-rose-600 dark:text-rose-400"
                            : "text-muted-foreground"
                        : "text-muted-foreground"
                    )}
                  >
                    {row.diffText}
                  </td>
                </tr>
              ))}
              <tr>
                <td className="sticky left-0 z-10 bg-card px-2.5 py-2 font-medium sm:px-3">
                  {t("scenarios.kpis.riskLabel")}
                </td>
                <td className="px-2.5 py-2 text-right whitespace-nowrap sm:px-3">
                  <Badge variant={riskBadgeVariant(scenarioA.breakeven_risk_level)}>
                    {t(`scenarios.risk.${scenarioA.breakeven_risk_level}`)}
                  </Badge>
                </td>
                <td className="px-2.5 py-2 text-right whitespace-nowrap sm:px-3">
                  <Badge variant={riskBadgeVariant(scenarioB.breakeven_risk_level)}>
                    {t(`scenarios.risk.${scenarioB.breakeven_risk_level}`)}
                  </Badge>
                </td>
                <td className="px-2.5 py-2 text-right whitespace-nowrap text-muted-foreground sm:px-3">
                  —
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
