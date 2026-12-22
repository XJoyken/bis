"""Global multi-entity search endpoints (WP-04 owner, DEMO-03)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.db.session import get_db
from app.models.entities import User
from app.schemas.search import GlobalSearchResponse
from app.services.content_i18n import SupportedLocale
from app.services.global_search import execute_global_search

router = APIRouter(prefix="/search", tags=["search"])


@router.get("/status")
def search_module_status(_current_user: User = Depends(get_current_user)) -> dict[str, str]:
    return {"module": "search", "work_package": "WP-04", "status": "active"}


@router.get("", response_model=GlobalSearchResponse)
def global_search(
    q: str = Query(default="", max_length=160),
    types: str | None = Query(default=None),
    limit: int = Query(default=20, ge=1, le=100),
    locale: SupportedLocale = Query(default="en"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> GlobalSearchResponse:
    return execute_global_search(
        db,
        q=q,
        types_param=types,
        limit=limit,
        locale=locale,
        viewer_role=current_user.role.code,
    )
