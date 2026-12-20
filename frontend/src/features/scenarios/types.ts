import type { Locale } from "@/lib/i18n";

export type RiskLevel = "low" | "moderate" | "elevated" | "critical";

export interface ScenarioTotals {
  revenue: number;
  net_profit: number;
  cash_flow: number;
  market_share_pct: number;
}

export interface ScenarioMonthlyPoint {
  period: string;
  baseline_revenue: number;
  projected_revenue: number;
  baseline_net_profit: number;
  projected_net_profit: number;
  baseline_cash_flow: number;
  projected_cash_flow: number;
  baseline_market_share_pct: number;
  projected_market_share_pct: number;
}

export interface ScenarioLevers {
  horizon_months: number;
  price_change_pct: number;
  marketing_change_pct: number;
  cost_efficiency_pct: number;
  rate_shock_bps: number;
  inflation_shock_pct: number;
  competitor_aggression_pct: number;
}

export interface ScenarioSimulateRequest extends ScenarioLevers {
  company_id: number;
}

export interface ScenarioCreateRequest extends ScenarioSimulateRequest {
  name: string;
  description: string;
}

export interface ScenarioSimulationResult {
  company_id: number;
  company_name: string;
  horizon_months: number;
  baseline_totals: ScenarioTotals;
  projected_totals: ScenarioTotals;
  delta_pct: ScenarioTotals;
  monthly_comparison: ScenarioMonthlyPoint[];
  breakeven_risk_level: RiskLevel;
}

export interface ScenarioResponse extends ScenarioLevers {
  id: number;
  company_id: number;
  company_name: string;
  created_by_id: number | null;
  created_by_name: string | null;
  name: string;
  description: string;
  baseline_totals: ScenarioTotals;
  projected_totals: ScenarioTotals;
  delta_pct: ScenarioTotals;
  breakeven_risk_level: RiskLevel;
  created_at: string;
}

export type LeverKey = Exclude<keyof ScenarioLevers, "horizon_months">;

export interface LeverConfig {
  key: LeverKey;
  min: number;
  max: number;
  step: number;
  unit: "pct" | "bps";
}

export const LEVER_CONFIGS: readonly LeverConfig[] = [
  { key: "price_change_pct", min: -15, max: 20, step: 0.5, unit: "pct" },
  { key: "marketing_change_pct", min: -25, max: 40, step: 1, unit: "pct" },
  { key: "cost_efficiency_pct", min: -10, max: 20, step: 0.5, unit: "pct" },
  { key: "rate_shock_bps", min: -150, max: 400, step: 25, unit: "bps" },
  { key: "inflation_shock_pct", min: -2, max: 8, step: 0.5, unit: "pct" },
  { key: "competitor_aggression_pct", min: 0, max: 18, step: 0.5, unit: "pct" },
] as const;

export const SCENARIO_HORIZONS: readonly number[] = [6, 12, 18, 24] as const;

export const DEFAULT_LEVERS: ScenarioLevers = {
  horizon_months: 12,
  price_change_pct: 0,
  marketing_change_pct: 0,
  cost_efficiency_pct: 0,
  rate_shock_bps: 0,
  inflation_shock_pct: 0,
  competitor_aggression_pct: 0,
};

export const PRESET_LEVERS: Record<"base" | "growth" | "stress", ScenarioLevers> = {
  base: {
    horizon_months: 12,
    price_change_pct: 2.5,
    marketing_change_pct: 4,
    cost_efficiency_pct: 3,
    rate_shock_bps: 0,
    inflation_shock_pct: 0,
    competitor_aggression_pct: 1,
  },
  growth: {
    horizon_months: 12,
    price_change_pct: 5,
    marketing_change_pct: 6,
    cost_efficiency_pct: 8,
    rate_shock_bps: -25,
    inflation_shock_pct: 0,
    competitor_aggression_pct: 2,
  },
  stress: {
    horizon_months: 12,
    price_change_pct: -2.5,
    marketing_change_pct: -6,
    cost_efficiency_pct: 2,
    rate_shock_bps: 225,
    inflation_shock_pct: 3,
    competitor_aggression_pct: 11,
  },
};

export function riskBadgeVariant(
  risk: RiskLevel
): "success" | "warning" | "destructive" | "secondary" {
  if (risk === "low") return "success";
  if (risk === "moderate") return "warning";
  return "destructive";
}

export function formatScenarioNumber(value: number, locale: Locale, decimals = 1): string {
  return new Intl.NumberFormat(locale === "ru" ? "ru-RU" : "en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatSigned(value: number, locale: Locale, decimals = 1): string {
  const sign = value > 0 ? "+" : "";
  return `${sign}${formatScenarioNumber(value, locale, decimals)}`;
}

export function formatMonthShort(isoDate: string, locale: Locale): string {
  const [yr, mo] = isoDate.split("-").map(Number);
  if (!yr || !mo) return isoDate;
  const dt = new Date(Date.UTC(yr, mo - 1, 1));
  return new Intl.DateTimeFormat(locale === "ru" ? "ru-RU" : "en-US", {
    month: "short",
    year: "2-digit",
    timeZone: "UTC",
  }).format(dt);
}
