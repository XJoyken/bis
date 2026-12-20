"""Competitor & FRED macro overlay endpoints (WP-01 owner)."""

from __future__ import annotations

from fastapi import APIRouter, Depends

from app.core.deps import get_current_user
from app.models.entities import User

router = APIRouter(prefix="/competitors", tags=["competitors"])


@router.get("/status")
def competitors_module_status(_current_user: User = Depends(get_current_user)) -> dict[str, str]:
    return {"module": "competitors", "work_package": "WP-01", "status": "ready_for_implementation"}
