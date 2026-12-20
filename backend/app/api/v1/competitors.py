"""Competitor Benchmarking & FRED Macroeconomic Overlay API endpoints (WP-01)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.db.session import get_db
from app.models.entities import User
from app.schemas.competitors import (
    CompetitorComparisonResponse,
    CompetitorMetric,
    MacroCompanyMetric,
    MacroOverlayResponse,
    MacroSeriesCode,
)
from app.services.kpi_analytics import get_competitor_comparison, get_macro_overlay

router = APIRouter(prefix="/competitors", tags=["competitors"])


@router.get("/status")
def competitors_module_status(_current_user: User = Depends(get_current_user)) -> dict[str, str]:
    return {"module": "competitors", "work_package": "WP-01", "status": "active"}


@router.get("/comparison", response_model=CompetitorComparisonResponse)
def competitor_comparison(
    start_year: int = Query(default=2021, ge=2000, le=2100),
    end_year: int = Query(default=2026, ge=2000, le=2100),
    metric: CompetitorMetric = Query(default="revenue"),
    _current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CompetitorComparisonResponse:
    return get_competitor_comparison(
        db=db,
        start_year=start_year,
        end_year=end_year,
        metric=metric,
    )


@router.get("/macro-overlay", response_model=MacroOverlayResponse)
def competitor_macro_overlay(
    company_id: int | None = Query(default=None, ge=1),
    series_code: MacroSeriesCode = Query(default="CPI_YOY"),
    company_metric: MacroCompanyMetric = Query(default="revenue"),
    _current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MacroOverlayResponse:
    return get_macro_overlay(
        db=db,
        company_id=company_id,
        series_code=series_code,
        company_metric=company_metric,
    )
