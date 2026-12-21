"""What-If scenario simulation endpoints (WP-03 owner)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.db.session import get_db
from app.models.entities import User
from app.schemas.scenarios import (
    ScenarioCreateRequest,
    ScenarioResponse,
    ScenarioSimulateRequest,
    ScenarioSimulationResult,
)
from app.services.content_i18n import SupportedLocale
from app.services.scenario_simulator import (
    create_scenario,
    delete_scenario,
    list_scenarios,
    simulate_scenario,
)

router = APIRouter(prefix="/scenarios", tags=["scenarios"])


@router.get("/status")
def scenarios_module_status(_current_user: User = Depends(get_current_user)) -> dict[str, str]:
    return {"module": "scenarios", "work_package": "WP-03", "status": "active"}


@router.post("/simulate", response_model=ScenarioSimulationResult)
def run_scenario_simulation(
    payload: ScenarioSimulateRequest,
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
) -> ScenarioSimulationResult:
    return simulate_scenario(db, payload)


@router.get("", response_model=list[ScenarioResponse])
def get_saved_scenarios(
    company_id: int | None = Query(default=None, ge=1),
    locale: SupportedLocale = Query(default="en"),
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
) -> list[ScenarioResponse]:
    return list_scenarios(db, company_id=company_id, locale=locale)


@router.post("", response_model=ScenarioResponse, status_code=status.HTTP_201_CREATED)
def save_scenario(
    payload: ScenarioCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ScenarioResponse:
    return create_scenario(db, payload, current_user)


@router.delete("/{scenario_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_scenario(
    scenario_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Response:
    delete_scenario(db, scenario_id, current_user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
