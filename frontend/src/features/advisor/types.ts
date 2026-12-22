import type { Locale } from "@/lib/i18n";

export type AdvisorMode = "llm" | "offline_analytical_engine";
export type RecommendationRiskLevel = "low" | "moderate" | "high" | "critical";

export interface AdvisorContextSnapshot {
  latest_period: string;
  ltm_revenue: number;
  ltm_net_profit: number;
  ltm_ebitda_margin_pct: number;
  revenue_yoy_pct: number;
  revenue_mom_pct: number;
  worst_segment_label: string;
  worst_segment_variance_pct: number;
  open_high_anomalies: number;
  top_anomaly_title: string | null;
  market_share_pct: number;
  top_competitor_name: string | null;
  competitor_share_gap_pp: number;
  latest_forecast_metric: string | null;
  latest_forecast_delta_pct: number | null;
  selected_scenario_name: string | null;
  selected_scenario_profit_delta_pct: number | null;
  selected_scenario_risk: string | null;
  latest_fed_funds: number;
  latest_cpi_yoy: number;
}

export interface AdvisorRecommendation {
  title: string;
  action: string;
  rationale: string;
  cited_metrics: string[];
  risk_level: RecommendationRiskLevel;
  expected_impact: string;
}

export interface AdvisorStatusResponse {
  module: string;
  work_package: string;
  status: string;
  online_enabled: boolean;
  llm_configured: boolean;
  effective_mode: AdvisorMode;
  cache_ttl_seconds: number;
  cached_entries: number;
}

export interface AdvisorResponse {
  mode: AdvisorMode;
  model_used?: string | null;
  cached?: boolean;
  generated_at: string;
  company_id: number;
  company_name: string;
  locale: Locale;
  question: string | null;
  executive_summary: string;
  context_snapshot: AdvisorContextSnapshot;
  recommendations: AdvisorRecommendation[];
  follow_up_prompts: string[];
}

export interface AdvisorAskRequest {
  company_id: number;
  question: string;
  scenario_id: number | null;
  locale: Locale;
}

export interface ScenarioOption {
  id: number;
  name: string;
  breakeven_risk_level: string;
}

export function advisorRiskVariant(
  risk: RecommendationRiskLevel
): "success" | "warning" | "destructive" {
  if (risk === "low") return "success";
  if (risk === "moderate") return "warning";
  return "destructive";
}

export function formatAdvisorNum(value: number, locale: Locale, decimals = 1): string {
  return new Intl.NumberFormat(locale === "ru" ? "ru-RU" : "en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatAdvisorSigned(value: number, locale: Locale, decimals = 1): string {
  const sign = value > 0 ? "+" : "";
  return `${sign}${formatAdvisorNum(value, locale, decimals)}`;
}
