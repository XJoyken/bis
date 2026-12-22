"""Executive Decision Advisor endpoints (WP-03 owner)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.db.session import get_db
from app.models.entities import User
from app.schemas.advisor import (
    AdvisorAskRequest,
    AdvisorLocale,
    AdvisorResponse,
    AdvisorStatusResponse,
)
from app.services.decision_advisor import (
    generate_advisor_response,
    get_advisor_status,
    get_cached_advisor_brief,
)

router = APIRouter(prefix="/advisor", tags=["advisor"])


@router.get("/status", response_model=AdvisorStatusResponse)
def advisor_module_status(
    response: Response,
    _current_user: User = Depends(get_current_user),
) -> AdvisorStatusResponse:
    response.headers["Cache-Control"] = "no-store"
    return get_advisor_status()


@router.get(
    "/brief",
    response_model=AdvisorResponse,
    responses={status.HTTP_204_NO_CONTENT: {"description": "No cached brief available yet."}},
)
def get_executive_brief(
    response: Response,
    company_id: int = Query(..., ge=1),
    scenario_id: int | None = Query(default=None, ge=1),
    locale: AdvisorLocale = Query(default="en"),
    refresh: bool = Query(default=False),
    cache_only: bool = Query(default=False),
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
) -> AdvisorResponse | Response:
    response.headers["Cache-Control"] = "no-store"
    if cache_only and not refresh:
        cached = get_cached_advisor_brief(
            db,
            company_id=company_id,
            scenario_id=scenario_id,
            locale=locale,
        )
        if cached is None:
            return Response(
                status_code=status.HTTP_204_NO_CONTENT,
                headers={"Cache-Control": "no-store"},
            )
        return cached

    return generate_advisor_response(
        db,
        company_id=company_id,
        scenario_id=scenario_id,
        locale=locale,
        question=None,
        refresh=refresh,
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
