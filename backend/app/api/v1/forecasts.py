"""ML forecasting endpoints (WP-03 owner)."""

from __future__ import annotations

from fastapi import APIRouter, Depends

from app.core.deps import get_current_user
from app.models.entities import User

router = APIRouter(prefix="/forecasts", tags=["forecasts"])


@router.get("/status")
def forecasts_module_status(_current_user: User = Depends(get_current_user)) -> dict[str, str]:
    return {"module": "forecasts", "work_package": "WP-03", "status": "ready_for_implementation"}
