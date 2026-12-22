"""Pydantic contracts for the Executive Decision Advisor (WP-03)."""

from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

AdvisorMode = Literal["llm", "offline_analytical_engine"]
AdvisorLocale = Literal["en", "ru"]
RecommendationRiskLevel = Literal["low", "moderate", "high", "critical"]


class AdvisorAskRequest(BaseModel):
    company_id: int = Field(..., ge=1)
    question: str = Field(..., min_length=3, max_length=600)
    scenario_id: int | None = Field(default=None, ge=1)
    locale: AdvisorLocale = "en"


class AdvisorContextSnapshot(BaseModel):
    latest_period: str
    ltm_revenue: float
    ltm_net_profit: float
    ltm_ebitda_margin_pct: float
    revenue_yoy_pct: float
    revenue_mom_pct: float
    worst_segment_label: str
    worst_segment_variance_pct: float
    open_high_anomalies: int
    top_anomaly_title: str | None = None
    market_share_pct: float
    top_competitor_name: str | None = None
    competitor_share_gap_pp: float
    latest_forecast_metric: str | None = None
    latest_forecast_delta_pct: float | None = None
    selected_scenario_name: str | None = None
    selected_scenario_profit_delta_pct: float | None = None
    selected_scenario_risk: str | None = None
    latest_fed_funds: float
    latest_cpi_yoy: float


class AdvisorRecommendation(BaseModel):
    title: str
    action: str
    rationale: str
    cited_metrics: list[str]
    risk_level: RecommendationRiskLevel
    expected_impact: str


class AdvisorStatusResponse(BaseModel):
    module: str = "advisor"
    work_package: str = "WP-03"
    status: str = "active"
    online_enabled: bool
    llm_configured: bool
    effective_mode: AdvisorMode
    cache_ttl_seconds: int
    cached_entries: int


class AdvisorResponse(BaseModel):
    mode: AdvisorMode
    model_used: str | None = None
    cached: bool = False
    generated_at: datetime
    company_id: int
    company_name: str
    locale: AdvisorLocale
    question: str | None = None
    executive_summary: str
    context_snapshot: AdvisorContextSnapshot
    recommendations: list[AdvisorRecommendation]
    follow_up_prompts: list[str]
