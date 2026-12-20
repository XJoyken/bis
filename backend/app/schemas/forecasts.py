"""Pydantic contracts for the ML Forecasting Engine (WP-03)."""

from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

TargetMetric = Literal[
    "revenue",
    "net_profit",
    "operating_cash_flow",
    "sales_volume",
    "market_share_pct",
]

ForecastModelName = Literal["HistGradientBoostingRegressor", "Ridge"]


class ForecastRunRequest(BaseModel):
    company_id: int = Field(..., ge=1)
    target_metric: TargetMetric = "revenue"
    model_name: ForecastModelName = "HistGradientBoostingRegressor"
    horizon_months: int = Field(default=6, ge=3, le=12)


class ForecastMetrics(BaseModel):
    mape: float
    mae: float
    r2: float


class FeatureImportanceItem(BaseModel):
    feature: str
    importance: float


class HistoricalPoint(BaseModel):
    period: str
    actual: float
    backtest_pred: float | None = None


class ForecastPoint(BaseModel):
    period: str
    point_pred: float
    lower_ci: float
    upper_ci: float


class ForecastRunResponse(BaseModel):
    id: int
    company_id: int
    company_name: str
    target_metric: TargetMetric
    model_name: ForecastModelName
    horizon_months: int
    metrics: ForecastMetrics
    feature_importances: list[FeatureImportanceItem]
    historical_points: list[HistoricalPoint]
    forecast_points: list[ForecastPoint]
    created_at: datetime
