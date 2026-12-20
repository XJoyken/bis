import type { CompanyBrief } from "@/lib/company-context";
import type { Locale } from "@/lib/i18n";

export type KpiKey =
  | "revenue"
  | "net_profit"
  | "ebitda_margin"
  | "operating_cash_flow"
  | "sales_volume"
  | "market_share_pct";

export type KpiUnit = "usd_m" | "pct" | "units";
export type VarianceStatus = "on_track" | "watch" | "critical";
export type Granularity = "year" | "quarter" | "month";

export interface KpiMetricCard {
  key: KpiKey;
  value: number;
  previous_value: number;
  yoy_delta_pct: number | null;
  mom_delta_pct: number | null;
  plan_value: number | null;
  plan_variance_pct: number | null;
  unit: KpiUnit;
}

export interface PlanActualPoint {
  period: string;
  revenue_actual: number;
  revenue_plan: number;
  net_profit_actual: number;
  net_profit_plan: number;
  ebitda_margin_pct: number;
  operating_cash_flow: number;
  variance_pct: number;
  status: VarianceStatus;
}

export interface DashboardSummaryResponse {
  company: CompanyBrief;
  year: number;
  available_years: number[];
  kpis: KpiMetricCard[];
  plan_vs_actual: PlanActualPoint[];
}

export interface DrilldownFilters {
  company_id: number;
  granularity: Granularity;
  year: number | null;
  quarter: number | null;
  region: string | null;
  product_line: string | null;
}

export interface DrilldownPoint {
  period: string;
  year: number;
  quarter: number | null;
  month: number | null;
  revenue_actual: number;
  revenue_plan: number;
  net_profit_actual: number;
  net_profit_plan: number;
  ebitda: number;
  ebitda_margin_pct: number;
  operating_cash_flow: number;
  sales_volume: number;
  market_share_pct: number;
  variance_pct: number;
  status: VarianceStatus;
}

export interface SegmentBreakdown {
  name: string;
  revenue_actual: number;
  revenue_plan: number;
  net_profit_actual: number;
  ebitda_margin_pct: number;
  operating_cash_flow: number;
  sales_volume: number;
  share_of_revenue_pct: number;
  variance_pct: number;
  status: VarianceStatus;
}

export interface DrilldownResponse {
  company: CompanyBrief;
  filters_applied: DrilldownFilters;
  available_years: number[];
  available_regions: string[];
  available_product_lines: string[];
  series: DrilldownPoint[];
  breakdown_by_region: SegmentBreakdown[];
  breakdown_by_product: SegmentBreakdown[];
}

type TranslateFn = (key: string, params?: Record<string, string | number>) => string;

export function formatNumber(value: number, locale: Locale, maxFractionDigits = 1): string {
  return new Intl.NumberFormat(locale === "ru" ? "ru-RU" : "en-US", {
    maximumFractionDigits: maxFractionDigits,
    minimumFractionDigits: maxFractionDigits > 0 ? 1 : 0,
  }).format(value);
}

export function formatKpiValue(
  value: number,
  unit: KpiUnit,
  locale: Locale,
  t: TranslateFn
): string {
  if (unit === "usd_m") {
    return t("dashboard.units.usdM", { value: formatNumber(value, locale, 1) });
  }
  if (unit === "pct") {
    return t("dashboard.units.pct", { value: formatNumber(value, locale, 1) });
  }
  return t("dashboard.units.units", { value: formatNumber(Math.round(value), locale, 0) });
}

export function formatSignedPct(value: number, locale: Locale): string {
  const sign = value > 0 ? "+" : "";
  return `${sign}${formatNumber(value, locale, 1)}%`;
}

export function formatPeriodMonth(period: string, locale: Locale): string {
  const parts = period.split("-");
  if (parts.length !== 2) return period;
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  if (!Number.isFinite(year) || !Number.isFinite(month) || month < 1 || month > 12) {
    return period;
  }
  const dt = new Date(Date.UTC(year, month - 1, 1));
  return new Intl.DateTimeFormat(locale === "ru" ? "ru-RU" : "en-US", {
    month: "short",
    year: "2-digit",
    timeZone: "UTC",
  }).format(dt);
}

export function translateRegion(region: string, t: TranslateFn): string {
  const key = `dashboard.regions.${region}`;
  const translated = t(key);
  return translated === key ? region : translated;
}

export function translateProductLine(product: string, t: TranslateFn): string {
  const key = `dashboard.products.${product}`;
  const translated = t(key);
  return translated === key ? product : translated;
}

export function statusBadgeVariant(status: VarianceStatus): "success" | "warning" | "destructive" {
  if (status === "critical") return "destructive";
  if (status === "watch") return "warning";
  return "success";
}
