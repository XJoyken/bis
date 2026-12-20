"""Real scikit-learn time-series forecasting engine with walk-forward backtest (WP-03)."""

from __future__ import annotations

import json
import math
from datetime import date
from typing import Any

import numpy as np
import pandas as pd
from fastapi import HTTPException, status
from sklearn.base import BaseEstimator, RegressorMixin
from sklearn.ensemble import HistGradientBoostingRegressor
from sklearn.inspection import permutation_importance
from sklearn.linear_model import Ridge
from sklearn.metrics import r2_score
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.entities import AuditLog, Company, FinancialRecord, ForecastRun, MacroIndicator, User
from app.schemas.forecasts import (
    FeatureImportanceItem,
    ForecastMetrics,
    ForecastModelName,
    ForecastPoint,
    ForecastRunRequest,
    ForecastRunResponse,
    HistoricalPoint,
    TargetMetric,
)

FEATURE_NAMES: tuple[str, ...] = (
    "lag_1",
    "lag_2",
    "lag_3",
    "lag_6",
    "lag_12",
    "rolling_mean_3",
    "rolling_std_3",
    "rolling_mean_6",
    "rolling_std_6",
    "month_sin",
    "month_cos",
    "is_q4_flush",
    "trend_idx",
    "cpi_yoy_lag1",
    "fed_funds_lag1",
    "gdp_growth_lag1",
    "indpro_lag1",
)

TREND_COL_IDX = FEATURE_NAMES.index("trend_idx")
MACRO_SERIES: tuple[str, ...] = ("CPI_YOY", "FED_FUNDS", "GDP_GROWTH", "INDPRO")
MAX_LAG = 12
HOLDOUT_MONTHS = 12


class _DetrendedHGBR(BaseEstimator, RegressorMixin):
    """Linear trend + HistGradientBoostingRegressor residual learner for extrapolating series."""

    def __init__(self, random_state: int = 42) -> None:
        self.random_state = random_state

    def fit(self, X: np.ndarray, y: np.ndarray) -> _DetrendedHGBR:
        t = X[:, TREND_COL_IDX].astype(float)
        if np.std(t) > 1e-9:
            slope, intercept = np.polyfit(t, y, 1)
        else:
            slope, intercept = 0.0, float(np.mean(y))
        self.slope_ = float(slope)
        self.intercept_ = float(intercept)
        residuals = y - (self.intercept_ + self.slope_ * t)
        self.model_ = HistGradientBoostingRegressor(
            max_iter=120,
            learning_rate=0.06,
            max_depth=4,
            min_samples_leaf=5,
            l2_regularization=0.5,
            random_state=self.random_state,
        )
        self.model_.fit(X, residuals)
        return self

    def predict(self, X: np.ndarray) -> np.ndarray:
        t = X[:, TREND_COL_IDX].astype(float)
        base_trend = self.intercept_ + self.slope_ * t
        return base_trend + self.model_.predict(X)


def _build_estimator(model_name: ForecastModelName) -> BaseEstimator:
    if model_name == "Ridge":
        return Pipeline(
            steps=[
                ("scaler", StandardScaler()),
                ("ridge", Ridge(alpha=5.0)),
            ]
        )
    return _DetrendedHGBR(random_state=42)


def _add_months(dt: date, months: int) -> date:
    total = (dt.year * 12 + (dt.month - 1)) + months
    year, month_zero = divmod(total, 12)
    return date(year, month_zero + 1, 1)


def _load_monthly_series(
    db: Session,
    company_id: int,
    target_metric: TargetMetric,
) -> tuple[Company, pd.DataFrame]:
    company = db.query(Company).filter(Company.id == company_id).first()
    if company is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Company not found.")

    metric_expr_map = {
        "revenue": func.sum(FinancialRecord.revenue_actual),
        "net_profit": func.sum(FinancialRecord.net_profit_actual),
        "operating_cash_flow": func.sum(FinancialRecord.operating_cash_flow),
        "sales_volume": func.sum(FinancialRecord.sales_volume),
        "market_share_pct": func.avg(FinancialRecord.market_share_pct),
    }
    agg_expr = metric_expr_map[target_metric]

    rows = (
        db.query(FinancialRecord.period_date, agg_expr.label("y"))
        .filter(FinancialRecord.company_id == company_id)
        .group_by(FinancialRecord.period_date)
        .order_by(FinancialRecord.period_date.asc())
        .all()
    )
    if len(rows) < MAX_LAG + HOLDOUT_MONTHS + 6:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Insufficient historical data (minimum 30 monthly observations required).",
        )

    df = pd.DataFrame(
        [{"period_date": r.period_date, "y": float(r.y)} for r in rows]
    ).sort_values("period_date").reset_index(drop=True)

    macro_rows = (
        db.query(MacroIndicator.period_date, MacroIndicator.series_code, MacroIndicator.value)
        .filter(MacroIndicator.series_code.in_(MACRO_SERIES))
        .all()
    )
    macro_map: dict[date, dict[str, float]] = {}
    for pdate, code, val in macro_rows:
        macro_map.setdefault(pdate, {})[code] = float(val)

    for code in MACRO_SERIES:
        df[code] = [macro_map.get(p, {}).get(code, np.nan) for p in df["period_date"]]
        df[code] = df[code].ffill().bfill().fillna(0.0)

    return company, df


def _feature_row_at(
    y_history: list[float],
    macro_lag1: tuple[float, float, float, float],
    target_date: date,
    trend_idx: int,
) -> list[float]:
    n = len(y_history)
    lag_1 = y_history[n - 1]
    lag_2 = y_history[n - 2]
    lag_3 = y_history[n - 3]
    lag_6 = y_history[n - 6]
    lag_12 = y_history[n - 12]

    win3 = y_history[n - 3 : n]
    win6 = y_history[n - 6 : n]
    rolling_mean_3 = float(np.mean(win3))
    rolling_std_3 = float(np.std(win3, ddof=0))
    rolling_mean_6 = float(np.mean(win6))
    rolling_std_6 = float(np.std(win6, ddof=0))

    angle = 2.0 * math.pi * target_date.month / 12.0
    month_sin = math.sin(angle)
    month_cos = math.cos(angle)
    is_q4_flush = 1.0 if target_date.month == 12 else 0.0

    cpi_l1, fed_l1, gdp_l1, indpro_l1 = macro_lag1
    return [
        lag_1,
        lag_2,
        lag_3,
        lag_6,
        lag_12,
        rolling_mean_3,
        rolling_std_3,
        rolling_mean_6,
        rolling_std_6,
        month_sin,
        month_cos,
        is_q4_flush,
        float(trend_idx),
        cpi_l1,
        fed_l1,
        gdp_l1,
        indpro_l1,
    ]


def _build_supervised_matrix(df: pd.DataFrame) -> tuple[np.ndarray, np.ndarray, list[date]]:
    y_all = df["y"].tolist()
    periods = df["period_date"].tolist()
    X_rows: list[list[float]] = []
    y_rows: list[float] = []
    target_dates: list[date] = []

    for idx in range(MAX_LAG, len(df)):
        macro_lag1 = (
            float(df.at[idx - 1, "CPI_YOY"]),
            float(df.at[idx - 1, "FED_FUNDS"]),
            float(df.at[idx - 1, "GDP_GROWTH"]),
            float(df.at[idx - 1, "INDPRO"]),
        )
        X_rows.append(_feature_row_at(y_all[:idx], macro_lag1, periods[idx], idx))
        y_rows.append(float(y_all[idx]))
        target_dates.append(periods[idx])

    return np.asarray(X_rows, dtype=float), np.asarray(y_rows, dtype=float), target_dates


def _compute_feature_importances(
    model_name: ForecastModelName,
    full_model: BaseEstimator,
    X_train_ho: np.ndarray,
    y_train_ho: np.ndarray,
    X_val_ho: np.ndarray,
    y_val_ho: np.ndarray,
) -> list[FeatureImportanceItem]:
    if model_name == "Ridge":
        assert isinstance(full_model, Pipeline)
        ridge = full_model.named_steps["ridge"]
        raw_weights = np.abs(np.asarray(ridge.coef_, dtype=float))
    else:
        holdout_model = _build_estimator(model_name)
        holdout_model.fit(X_train_ho, y_train_ho)
        perm = permutation_importance(
            holdout_model,
            X_val_ho,
            y_val_ho,
            n_repeats=8,
            random_state=42,
            scoring="neg_mean_absolute_error",
        )
        raw_weights = np.maximum(0.0, np.asarray(perm.importances_mean, dtype=float))
        if float(np.sum(raw_weights)) <= 1e-12:
            raw_weights = np.abs(np.asarray(perm.importances_mean, dtype=float))

    total = float(np.sum(raw_weights))
    if not math.isfinite(total) or total <= 1e-12:
        norm_weights = np.full(len(FEATURE_NAMES), 1.0 / len(FEATURE_NAMES), dtype=float)
    else:
        norm_weights = raw_weights / total

    items = [
        FeatureImportanceItem(feature=name, importance=round(float(weight), 4))
        for name, weight in zip(FEATURE_NAMES, norm_weights, strict=True)
    ]
    items.sort(key=lambda item: item.importance, reverse=True)
    return items[:10]


def _clamp_prediction(
    value: float,
    lower: float,
    upper: float,
    target_metric: TargetMetric,
) -> tuple[float, float, float]:
    if target_metric == "market_share_pct":
        point = min(98.0, max(1.0, value))
        low = max(0.0, min(point, lower))
        high = min(100.0, max(point, upper))
        return round(point, 3), round(low, 3), round(high, 3)

    if target_metric in ("revenue", "sales_volume"):
        point = max(0.0, value)
        low = max(0.0, min(point, lower))
        high = max(point, upper)
        decimals = 0 if target_metric == "sales_volume" else 3
        return round(point, decimals), round(low, decimals), round(high, decimals)

    low = min(value, lower)
    high = max(value, upper)
    return round(value, 3), round(low, 3), round(high, 3)


def run_forecast(db: Session, payload: ForecastRunRequest, current_user: User) -> ForecastRunResponse:
    company, df = _load_monthly_series(db, payload.company_id, payload.target_metric)
    X_all, y_all, supervised_dates = _build_supervised_matrix(df)
    n_samples = len(y_all)
    split_idx = n_samples - HOLDOUT_MONTHS

    # 1. Walk-forward expanding-window backtest over the last 12 months
    backtest_preds: list[float] = []
    backtest_actuals: list[float] = []
    backtest_map: dict[date, float] = {}

    for step in range(split_idx, n_samples):
        est = _build_estimator(payload.model_name)
        est.fit(X_all[:step], y_all[:step])
        pred_val = float(est.predict(X_all[step : step + 1])[0])
        actual_val = float(y_all[step])
        backtest_preds.append(pred_val)
        backtest_actuals.append(actual_val)
        backtest_map[supervised_dates[step]] = pred_val

    y_true_arr = np.asarray(backtest_actuals, dtype=float)
    y_pred_arr = np.asarray(backtest_preds, dtype=float)
    abs_errors = np.abs(y_true_arr - y_pred_arr)
    mae = float(np.mean(abs_errors))
    denom = np.maximum(np.abs(y_true_arr), 1e-6)
    mape = float(np.mean(abs_errors / denom) * 100.0)
    r2_val = float(r2_score(y_true_arr, y_pred_arr))
    if not math.isfinite(r2_val):
        r2_val = 0.0

    residuals = y_true_arr - y_pred_arr
    resid_std = float(np.std(residuals, ddof=1)) if len(residuals) > 1 else mae
    scale_floor = max(abs(float(np.mean(y_true_arr))) * 0.015, 1e-3)
    sigma = max(resid_std, mae * 0.85, scale_floor)

    # 2. Refit on full 72-month history
    full_model = _build_estimator(payload.model_name)
    full_model.fit(X_all, y_all)

    feature_importances = _compute_feature_importances(
        payload.model_name,
        full_model,
        X_all[:split_idx],
        y_all[:split_idx],
        X_all[split_idx:],
        y_all[split_idx:],
    )

    # 3. Recursive multi-step forecast ahead
    y_series = df["y"].tolist()
    last_period: date = df["period_date"].iloc[-1]
    latest_macro = (
        float(df["CPI_YOY"].iloc[-1]),
        float(df["FED_FUNDS"].iloc[-1]),
        float(df["GDP_GROWTH"].iloc[-1]),
        float(df["INDPRO"].iloc[-1]),
    )
    forecast_points: list[ForecastPoint] = []
    base_len = len(df)

    for step in range(1, payload.horizon_months + 1):
        next_period = _add_months(last_period, step)
        trend_idx = base_len + step - 1
        x_next = np.asarray(
            [_feature_row_at(y_series, latest_macro, next_period, trend_idx)],
            dtype=float,
        )
        raw_pred = float(full_model.predict(x_next)[0])
        half_width = 1.645 * sigma * math.sqrt(1.0 + 0.16 * (step - 1))
        point_pred, lower_ci, upper_ci = _clamp_prediction(
            raw_pred,
            raw_pred - half_width,
            raw_pred + half_width,
            payload.target_metric,
        )
        y_series.append(point_pred)
        forecast_points.append(
            ForecastPoint(
                period=next_period.isoformat(),
                point_pred=point_pred,
                lower_ci=lower_ci,
                upper_ci=upper_ci,
            )
        )

    decimals = 0 if payload.target_metric == "sales_volume" else 3
    historical_points: list[HistoricalPoint] = []
    for row in df.itertuples(index=False):
        pdate: date = row.period_date
        bt_val = backtest_map.get(pdate)
        historical_points.append(
            HistoricalPoint(
                period=pdate.isoformat(),
                actual=round(float(row.y), decimals),
                backtest_pred=round(bt_val, decimals) if bt_val is not None else None,
            )
        )

    metrics = ForecastMetrics(
        mape=round(mape, 2),
        mae=round(mae, 3),
        r2=round(r2_val, 4),
    )

    stored_payload: dict[str, Any] = {
        "historical_points": [pt.model_dump() for pt in historical_points],
        "forecast_points": [pt.model_dump() for pt in forecast_points],
    }

    run = ForecastRun(
        company_id=company.id,
        created_by_id=current_user.id,
        target_metric=payload.target_metric,
        model_name=payload.model_name,
        horizon_months=payload.horizon_months,
        mape=metrics.mape,
        mae=metrics.mae,
        r2_score=metrics.r2,
        feature_importances_json=json.dumps([item.model_dump() for item in feature_importances]),
        predictions_json=json.dumps(stored_payload),
    )
    db.add(run)
    db.flush()

    db.add(
        AuditLog(
            actor_id=current_user.id,
            action="FORECAST_RUN",
            entity_type="forecast_run",
            entity_id=str(run.id),
            details_json=json.dumps(
                {
                    "company_id": company.id,
                    "target_metric": payload.target_metric,
                    "model_name": payload.model_name,
                    "horizon_months": payload.horizon_months,
                    "mape": metrics.mape,
                    "r2": metrics.r2,
                }
            ),
        )
    )
    db.commit()
    db.refresh(run)

    return _serialize_forecast_run(run, company.name)


def _serialize_forecast_run(run: ForecastRun, company_name: str) -> ForecastRunResponse:
    raw_imps = json.loads(run.feature_importances_json or "[]")
    feature_importances = [FeatureImportanceItem.model_validate(item) for item in raw_imps]

    raw_preds = json.loads(run.predictions_json or "{}")
    if isinstance(raw_preds, list):
        historical_points: list[HistoricalPoint] = []
        forecast_points = [ForecastPoint.model_validate(pt) for pt in raw_preds]
    else:
        historical_points = [
            HistoricalPoint.model_validate(pt) for pt in raw_preds.get("historical_points", [])
        ]
        forecast_points = [
            ForecastPoint.model_validate(pt) for pt in raw_preds.get("forecast_points", [])
        ]

    return ForecastRunResponse(
        id=run.id,
        company_id=run.company_id,
        company_name=company_name,
        target_metric=run.target_metric,  # type: ignore[arg-type]
        model_name=run.model_name,  # type: ignore[arg-type]
        horizon_months=run.horizon_months,
        metrics=ForecastMetrics(mape=run.mape, mae=run.mae, r2=run.r2_score),
        feature_importances=feature_importances,
        historical_points=historical_points,
        forecast_points=forecast_points,
        created_at=run.created_at,
    )


def get_latest_forecasts(
    db: Session,
    company_id: int | None = None,
    target_metric: TargetMetric | None = None,
    limit: int = 10,
) -> list[ForecastRunResponse]:
    query = db.query(ForecastRun, Company.name).join(Company, Company.id == ForecastRun.company_id)
    if company_id is not None:
        query = query.filter(ForecastRun.company_id == company_id)
    if target_metric is not None:
        query = query.filter(ForecastRun.target_metric == target_metric)

    rows = query.order_by(ForecastRun.created_at.desc(), ForecastRun.id.desc()).limit(limit).all()
    return [_serialize_forecast_run(run, cname) for run, cname in rows]
