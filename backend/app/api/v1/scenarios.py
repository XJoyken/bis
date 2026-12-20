"""What-If scenario simulation endpoints (WP-03 owner)."""

from __future__ import annotations

from fastapi import APIRouter, Depends

from app.core.deps import get_current_user
from app.models.entities import User

router = APIRouter(prefix="/scenarios", tags=["scenarios"])


@router.get("/status")
def scenarios_module_status(_current_user: User = Depends(get_current_user)) -> dict[str, str]:
    return {"module": "scenarios", "work_package": "WP-03", "status": "ready_for_implementation"}
