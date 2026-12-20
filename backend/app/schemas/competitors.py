"""Pydantic v2 contracts for Competitor Benchmarking and FRED Macro Overlay."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel

from app.schemas.dashboard import CompanySummary

CompetitorMetric = Literal["revenue", "ebitda_margin", "market_share_pct"]
MacroCompanyMetric = Literal["revenue", "net_profit", "market_share_pct"]
MacroSeriesCode = Literal["CPI_YOY", "FED_FUNDS", "GDP_GROWTH", "INDPRO"]
CorrelationStrength = Literal[
    "strong_positive",
    "moderate_positive",
    "weak",
    "moderate_negative",
    "strong_negative",
]


class CompetitorTimelinePoint(BaseModel):
    period: str
    values: dict[str, float]


class CompetitorRanking(BaseModel):
    rank: int
    company: CompanySummary
    latest_value: float
    latest_month_value: float
    yoy_delta_pct: float | None = None
    period_span_value: float


class CompetitorComparisonResponse(BaseModel):
    metric: CompetitorMetric
    unit: Literal["usd_m", "pct"]
    start_year: int
    end_year: int
    available_years: list[int]
    companies: list[CompanySummary]
    timeline: list[CompetitorTimelinePoint]
    latest_rankings: list[CompetitorRanking]


class MacroSeriesOption(BaseModel):
    series_code: str
    indicator_name: str
    unit: str
    source: str


class MacroOverlayPoint(BaseModel):
    period: str
    company_value: float
    macro_value: float


class MacroOverlayResponse(BaseModel):
    company: CompanySummary
    company_metric: MacroCompanyMetric
    company_unit: Literal["usd_m", "pct"]
    series_code: MacroSeriesCode
    indicator_name: str
    unit: str
    source: str
    pearson_correlation: float
    correlation_strength: CorrelationStrength
    available_series: list[MacroSeriesOption]
    points: list[MacroOverlayPoint]
