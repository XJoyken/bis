import type { Locale } from "@/lib/i18n";

export type TargetMetric =
  | "revenue"
  | "net_profit"
  | "operating_cash_flow"
  | "sales_volume"
  | "market_share_pct";

export type ForecastModelName = "HistGradientBoostingRegressor" | "Ridge";

export interface ForecastRunRequest {
  company_id: number;
  target_metric: TargetMetric;
  model_name: ForecastModelName;
  horizon_months: number;
}

export interface ForecastMetrics {
  mape: number;
  mae: number;
  r2: number;
}

export interface FeatureImportanceItem {
  feature: string;
  importance: number;
}

export interface HistoricalPoint {
  period: string;
  actual: number;
  backtest_pred: number | null;
}

export interface ForecastPoint {
  period: string;
  point_pred: number;
  lower_ci: number;
  upper_ci: number;
}

export interface ForecastRunResponse {
  id: number;
  company_id: number;
  company_name: string;
  target_metric: TargetMetric;
  model_name: ForecastModelName;
  horizon_months: number;
  metrics: ForecastMetrics;
  feature_importances: FeatureImportanceItem[];
  historical_points: HistoricalPoint[];
  forecast_points: ForecastPoint[];
  created_at: string;
}

export const TARGET_METRICS: readonly TargetMetric[] = [
  "revenue",
  "net_profit",
  "operating_cash_flow",
  "sales_volume",
  "market_share_pct",
] as const;

export const FORECAST_MODELS: readonly ForecastModelName[] = [
  "HistGradientBoostingRegressor",
  "Ridge",
] as const;

export const FORECAST_HORIZONS: readonly number[] = [3, 6, 9, 12] as const;

export function formatNumber(value: number, locale: Locale, decimals = 2): string {
  return new Intl.NumberFormat(locale === "ru" ? "ru-RU" : "en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatMetricValue(
  value: number,
  metric: TargetMetric,
  locale: Locale,
  t: (key: string, params?: Record<string, string | number>) => string
): string {
  if (metric === "market_share_pct") {
    return t("forecasts.units.pct", { value: formatNumber(value, locale, 2) });
  }
  if (metric === "sales_volume") {
    return t("forecasts.units.units", { value: formatNumber(Math.round(value), locale, 0) });
  }
  return t("forecasts.units.usdM", { value: formatNumber(value, locale, 2) });
}

export function formatPeriodLabel(isoDate: string, locale: Locale): string {
  const [yr, mo] = isoDate.split("-").map(Number);
  if (!yr || !mo) return isoDate;
  const dt = new Date(Date.UTC(yr, mo - 1, 1));
  return new Intl.DateTimeFormat(locale === "ru" ? "ru-RU" : "en-US", {
    month: "short",
    year: "2-digit",
    timeZone: "UTC",
  }).format(dt);
}
