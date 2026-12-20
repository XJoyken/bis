"""Pydantic v2 contracts for Executive KPI Dashboard and Multi-Level Drill-Down."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict

KpiKey = Literal[
    "revenue",
    "net_profit",
    "ebitda_margin",
    "operating_cash_flow",
    "sales_volume",
    "market_share_pct",
]
KpiUnit = Literal["usd_m", "pct", "units"]
VarianceStatus = Literal["on_track", "watch", "critical"]
Granularity = Literal["year", "quarter", "month"]


class CompanySummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    slug: str
    name: str
    ticker: str
    sector: str
    headquarters: str
    is_primary: bool
    brand_color: str


class KpiMetricCard(BaseModel):
    key: KpiKey
    value: float
    previous_value: float
    yoy_delta_pct: float | None = None
    mom_delta_pct: float | None = None
    plan_value: float | None = None
    plan_variance_pct: float | None = None
    unit: KpiUnit


class PlanActualPoint(BaseModel):
    period: str
    revenue_actual: float
    revenue_plan: float
    net_profit_actual: float
    net_profit_plan: float
    ebitda_margin_pct: float
    operating_cash_flow: float
    variance_pct: float
    status: VarianceStatus


class DashboardSummaryResponse(BaseModel):
    company: CompanySummary
    year: int
    available_years: list[int]
    kpis: list[KpiMetricCard]
    plan_vs_actual: list[PlanActualPoint]


class DrilldownFilters(BaseModel):
    company_id: int
    granularity: Granularity
    year: int | None = None
    quarter: int | None = None
    region: str | None = None
    product_line: str | None = None


class DrilldownPoint(BaseModel):
    period: str
    year: int
    quarter: int | None = None
    month: int | None = None
    revenue_actual: float
    revenue_plan: float
    net_profit_actual: float
    net_profit_plan: float
    ebitda: float
    ebitda_margin_pct: float
    operating_cash_flow: float
    sales_volume: int
    market_share_pct: float
    variance_pct: float
    status: VarianceStatus


class SegmentBreakdown(BaseModel):
    name: str
    revenue_actual: float
    revenue_plan: float
    net_profit_actual: float
    ebitda_margin_pct: float
    operating_cash_flow: float
    sales_volume: int
    share_of_revenue_pct: float
    variance_pct: float
    status: VarianceStatus


class DrilldownResponse(BaseModel):
    company: CompanySummary
    filters_applied: DrilldownFilters
    available_years: list[int]
    available_regions: list[str]
    available_product_lines: list[str]
    series: list[DrilldownPoint]
    breakdown_by_region: list[SegmentBreakdown]
    breakdown_by_product: list[SegmentBreakdown]
