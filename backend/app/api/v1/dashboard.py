"""Dashboard endpoints (WP-01 owner; companies selector active in Phase 1)."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.db.session import get_db
from app.models.entities import Company, User
from app.schemas.auth import CompanyBrief

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("/companies", response_model=list[CompanyBrief])
def list_companies(
    _current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[CompanyBrief]:
    companies = db.query(Company).order_by(Company.is_primary.desc(), Company.id.asc()).all()
    return [CompanyBrief.model_validate(c) for c in companies]
