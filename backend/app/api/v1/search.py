"""Global multi-entity search endpoints (WP-04 owner)."""

from __future__ import annotations

from fastapi import APIRouter, Depends

from app.core.deps import get_current_user
from app.models.entities import User

router = APIRouter(prefix="/search", tags=["search"])


@router.get("/status")
def search_module_status(_current_user: User = Depends(get_current_user)) -> dict[str, str]:
    return {"module": "search", "work_package": "WP-04", "status": "ready_for_implementation"}
