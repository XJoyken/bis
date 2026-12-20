"""Pydantic contracts for the Interactive What-If Scenario Simulator (WP-03)."""

from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

RiskLevel = Literal["low", "moderate", "elevated", "critical"]


class ScenarioTotals(BaseModel):
    revenue: float
    net_profit: float
    cash_flow: float
    market_share_pct: float


class ScenarioMonthlyPoint(BaseModel):
    period: str
    baseline_revenue: float
    projected_revenue: float
    baseline_net_profit: float
    projected_net_profit: float
    baseline_cash_flow: float
    projected_cash_flow: float
    baseline_market_share_pct: float
    projected_market_share_pct: float


class ScenarioSimulateRequest(BaseModel):
    company_id: int = Field(..., ge=1)
    horizon_months: int = Field(default=12, ge=3, le=24)
    price_change_pct: float = Field(default=0.0, ge=-20.0, le=25.0)
    marketing_change_pct: float = Field(default=0.0, ge=-30.0, le=50.0)
    cost_efficiency_pct: float = Field(default=0.0, ge=-15.0, le=25.0)
    rate_shock_bps: float = Field(default=0.0, ge=-200.0, le=500.0)
    inflation_shock_pct: float = Field(default=0.0, ge=-3.0, le=10.0)
    competitor_aggression_pct: float = Field(default=0.0, ge=0.0, le=20.0)


class ScenarioSimulationResult(BaseModel):
    company_id: int
    company_name: str
    horizon_months: int
    baseline_totals: ScenarioTotals
    projected_totals: ScenarioTotals
    delta_pct: ScenarioTotals
    monthly_comparison: list[ScenarioMonthlyPoint]
    breakeven_risk_level: RiskLevel


class ScenarioCreateRequest(ScenarioSimulateRequest):
    name: str = Field(..., min_length=2, max_length=140)
    description: str = Field(default="", max_length=1000)


class ScenarioResponse(BaseModel):
    id: int
    company_id: int
    company_name: str
    created_by_id: int | None
    created_by_name: str | None
    name: str
    description: str
    horizon_months: int
    price_change_pct: float
    marketing_change_pct: float
    cost_efficiency_pct: float
    rate_shock_bps: float
    inflation_shock_pct: float
    competitor_aggression_pct: float
    baseline_totals: ScenarioTotals
    projected_totals: ScenarioTotals
    delta_pct: ScenarioTotals
    breakeven_risk_level: RiskLevel
    created_at: datetime
