"""Executive KPI Dashboard and Multi-Level Drill-Down API endpoints (WP-01)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.db.session import get_db
from app.models.entities import Company, User
from app.schemas.dashboard import (
    CompanySummary,
    DashboardSummaryResponse,
    DrilldownResponse,
    Granularity,
)
from app.services.kpi_analytics import get_dashboard_drilldown, get_dashboard_summary

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("/companies", response_model=list[CompanySummary])
def list_companies(
    _current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[CompanySummary]:
    companies = db.query(Company).order_by(Company.is_primary.desc(), Company.id.asc()).all()
    return [CompanySummary.model_validate(c) for c in companies]


@router.get("/summary", response_model=DashboardSummaryResponse)
def dashboard_summary(
    company_id: int | None = Query(default=None, ge=1),
    year: int | None = Query(default=None, ge=2000, le=2100),
    _current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DashboardSummaryResponse:
    return get_dashboard_summary(db=db, company_id=company_id, year=year)


@router.get("/drilldown", response_model=DrilldownResponse)
def dashboard_drilldown(
    company_id: int | None = Query(default=None, ge=1),
    granularity: Granularity = Query(default="year"),
    year: int | None = Query(default=None, ge=2000, le=2100),
    quarter: int | None = Query(default=None, ge=1, le=4),
    region: str | None = Query(default=None, min_length=1, max_length=64),
    product_line: str | None = Query(default=None, min_length=1, max_length=80),
    _current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DrilldownResponse:
    return get_dashboard_drilldown(
        db=db,
        company_id=company_id,
        granularity=granularity,
        year=year,
        quarter=quarter,
        region=region,
        product_line=product_line,
    )
