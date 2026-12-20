"""ML forecasting endpoints (WP-03 owner)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.db.session import get_db
from app.models.entities import User
from app.schemas.forecasts import ForecastRunRequest, ForecastRunResponse, TargetMetric
from app.services.ml_forecast import get_latest_forecasts, run_forecast

router = APIRouter(prefix="/forecasts", tags=["forecasts"])


@router.get("/status")
def forecasts_module_status(_current_user: User = Depends(get_current_user)) -> dict[str, str]:
    return {"module": "forecasts", "work_package": "WP-03", "status": "active"}


@router.post("/run", response_model=ForecastRunResponse)
def execute_forecast_run(
    payload: ForecastRunRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ForecastRunResponse:
    return run_forecast(db, payload, current_user)


@router.get("/latest", response_model=list[ForecastRunResponse])
def list_latest_forecasts(
    company_id: int | None = Query(default=None, ge=1),
    target_metric: TargetMetric | None = Query(default=None),
    limit: int = Query(default=10, ge=1, le=50),
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
) -> list[ForecastRunResponse]:
    return get_latest_forecasts(db, company_id=company_id, target_metric=target_metric, limit=limit)
