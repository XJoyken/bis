"""Strategic reports & CSV financial import endpoints (WP-02 owner)."""

from __future__ import annotations

from fastapi import APIRouter, Depends

from app.core.deps import get_current_user
from app.models.entities import User

router = APIRouter(prefix="/reports", tags=["reports"])


@router.get("/status")
def reports_module_status(_current_user: User = Depends(get_current_user)) -> dict[str, str]:
    return {"module": "reports", "work_package": "WP-02", "status": "ready_for_implementation"}
