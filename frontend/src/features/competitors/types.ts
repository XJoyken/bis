import type { CompanyBrief } from "@/lib/company-context";
import type { Locale } from "@/lib/i18n";

export type CompetitorMetric = "revenue" | "ebitda_margin" | "market_share_pct";
export type MacroCompanyMetric = "revenue" | "net_profit" | "market_share_pct";
export type MacroSeriesCode = "CPI_YOY" | "FED_FUNDS" | "GDP_GROWTH" | "INDPRO";
export type CorrelationStrength =
  | "strong_positive"
  | "moderate_positive"
  | "weak"
  | "moderate_negative"
  | "strong_negative";

export interface CompetitorTimelinePoint {
  period: string;
  values: Record<string, number>;
}

export interface CompetitorRanking {
  rank: number;
  company: CompanyBrief;
  latest_value: number;
  latest_month_value: number;
  yoy_delta_pct: number | null;
  period_span_value: number;
}

export interface CompetitorComparisonResponse {
  metric: CompetitorMetric;
  unit: "usd_m" | "pct";
  start_year: number;
  end_year: number;
  available_years: number[];
  companies: CompanyBrief[];
  timeline: CompetitorTimelinePoint[];
  latest_rankings: CompetitorRanking[];
}

export interface MacroSeriesOption {
  series_code: MacroSeriesCode;
  indicator_name: string;
  unit: string;
  source: string;
}

export interface MacroOverlayPoint {
  period: string;
  company_value: number;
  macro_value: number;
}

export interface MacroOverlayResponse {
  company: CompanyBrief;
  company_metric: MacroCompanyMetric;
  company_unit: "usd_m" | "pct";
  series_code: MacroSeriesCode;
  indicator_name: string;
  unit: string;
  source: string;
  pearson_correlation: number;
  correlation_strength: CorrelationStrength;
  available_series: MacroSeriesOption[];
  points: MacroOverlayPoint[];
}

type TranslateFn = (key: string, params?: Record<string, string | number>) => string;

export function formatCompNumber(value: number, locale: Locale, digits = 1): string {
  return new Intl.NumberFormat(locale === "ru" ? "ru-RU" : "en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

export function formatCompMetric(
  value: number,
  unit: "usd_m" | "pct" | "index" | string,
  locale: Locale,
  t: TranslateFn
): string {
  const formatted = formatCompNumber(value, locale, 1);
  if (unit === "usd_m") {
    return t("competitors.macro.units.usdM", { value: formatted });
  }
  if (unit === "pct" || unit === "%") {
    return t("competitors.macro.units.pct", { value: formatted });
  }
  return t("competitors.macro.units.index", { value: formatted });
}

export function formatTimelineLabel(period: string, locale: Locale): string {
  const parts = period.split("-");
  if (parts.length !== 2) return period;
  const dt = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, 1));
  return new Intl.DateTimeFormat(locale === "ru" ? "ru-RU" : "en-US", {
    month: "short",
    year: "2-digit",
    timeZone: "UTC",
  }).format(dt);
}

export function correlationBadgeVariant(
  strength: CorrelationStrength
): "success" | "warning" | "destructive" | "secondary" {
  if (strength === "strong_positive" || strength === "moderate_positive") return "success";
  if (strength === "strong_negative") return "destructive";
  if (strength === "moderate_negative") return "warning";
  return "secondary";
}
