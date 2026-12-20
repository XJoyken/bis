"""Executive Decision Advisor endpoints (WP-03 owner)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.db.session import get_db
from app.models.entities import User
from app.schemas.advisor import AdvisorAskRequest, AdvisorLocale, AdvisorResponse
from app.services.decision_advisor import generate_advisor_response

router = APIRouter(prefix="/advisor", tags=["advisor"])


@router.get("/status")
def advisor_module_status(_current_user: User = Depends(get_current_user)) -> dict[str, str]:
    return {"module": "advisor", "work_package": "WP-03", "status": "active"}


@router.get("/brief", response_model=AdvisorResponse)
def get_executive_brief(
    company_id: int = Query(..., ge=1),
    scenario_id: int | None = Query(default=None, ge=1),
    locale: AdvisorLocale = Query(default="en"),
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
) -> AdvisorResponse:
    return generate_advisor_response(
        db,
        company_id=company_id,
        scenario_id=scenario_id,
        locale=locale,
        question=None,
    )


@router.post("/ask", response_model=AdvisorResponse)
def ask_decision_advisor(
    payload: AdvisorAskRequest,
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
) -> AdvisorResponse:
    return generate_advisor_response(
        db,
        company_id=payload.company_id,
        scenario_id=payload.scenario_id,
        locale=payload.locale,
        question=payload.question,
    )
