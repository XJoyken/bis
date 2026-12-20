"""Executive Decision Advisor endpoints (WP-03 owner)."""

from __future__ import annotations

from fastapi import APIRouter, Depends

from app.core.deps import get_current_user
from app.models.entities import User

router = APIRouter(prefix="/advisor", tags=["advisor"])


@router.get("/status")
def advisor_module_status(_current_user: User = Depends(get_current_user)) -> dict[str, str]:
    return {"module": "advisor", "work_package": "WP-03", "status": "ready_for_implementation"}
