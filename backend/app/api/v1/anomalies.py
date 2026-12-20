"""Anomaly detection and risk triage endpoints (WP-02 owner)."""

from __future__ import annotations

from fastapi import APIRouter, Depends

from app.core.deps import get_current_user
from app.models.entities import User

router = APIRouter(prefix="/anomalies", tags=["anomalies"])


@router.get("/status")
def anomalies_module_status(_current_user: User = Depends(get_current_user)) -> dict[str, str]:
    return {"module": "anomalies", "work_package": "WP-02", "status": "ready_for_implementation"}
