"""Admin Panel CRUD & RBAC endpoints (WP-04 owner, DEMO-04)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

from app.core.deps import require_roles
from app.db.session import get_db
from app.models.entities import User
from app.schemas.admin import (
    AdminAuditLogRead,
    AdminCompanyCreate,
    AdminCompanyRead,
    AdminCompanyUpdate,
    AdminMacroCreate,
    AdminMacroRead,
    AdminMacroUpdate,
    AdminThresholdCreate,
    AdminThresholdRead,
    AdminThresholdUpdate,
    AdminUserCreate,
    AdminUserRead,
    AdminUserUpdate,
    ResetDbResponse,
    RoleRead,
)
from app.services import admin_crud

router = APIRouter(
    prefix="/admin",
    tags=["admin"],
    dependencies=[Depends(require_roles("admin"))],
)


@router.get("/status")
def admin_module_status(current_user: User = Depends(require_roles("admin"))) -> dict[str, str]:
    return {
        "module": "admin",
        "work_package": "WP-04",
        "status": "active",
        "admin_email": current_user.email,
    }


# --- Roles ---


@router.get("/roles", response_model=list[RoleRead])
def get_roles(
    _current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> list[RoleRead]:
    return admin_crud.list_roles(db)


# --- Users CRUD ---


@router.get("/users", response_model=list[AdminUserRead])
def get_users(
    _current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> list[AdminUserRead]:
    return admin_crud.list_users(db)


@router.post("/users", response_model=AdminUserRead, status_code=status.HTTP_201_CREATED)
def post_user(
    payload: AdminUserCreate,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> AdminUserRead:
    return admin_crud.create_user(db, payload, current_user)


@router.patch("/users/{user_id}", response_model=AdminUserRead)
def patch_user(
    user_id: int,
    payload: AdminUserUpdate,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> AdminUserRead:
    return admin_crud.update_user(db, user_id, payload, current_user)


@router.delete("/users/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_user(
    user_id: int,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> Response:
    admin_crud.delete_user(db, user_id, current_user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# --- Companies CRUD ---


@router.get("/companies", response_model=list[AdminCompanyRead])
def get_companies(
    _current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> list[AdminCompanyRead]:
    return admin_crud.list_companies(db)


@router.post("/companies", response_model=AdminCompanyRead, status_code=status.HTTP_201_CREATED)
def post_company(
    payload: AdminCompanyCreate,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> AdminCompanyRead:
    return admin_crud.create_company(db, payload, current_user)


@router.put("/companies/{company_id}", response_model=AdminCompanyRead)
def put_company(
    company_id: int,
    payload: AdminCompanyUpdate,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> AdminCompanyRead:
    return admin_crud.update_company(db, company_id, payload, current_user)


@router.delete("/companies/{company_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_company(
    company_id: int,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> Response:
    admin_crud.delete_company(db, company_id, current_user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# --- Macro Indicators CRUD ---


@router.get("/macro", response_model=list[AdminMacroRead])
def get_macro(
    series_code: str | None = Query(default=None, max_length=32),
    limit: int = Query(default=80, ge=1, le=500),
    _current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> list[AdminMacroRead]:
    return admin_crud.list_macro_indicators(db, series_code=series_code, limit=limit)


@router.post("/macro", response_model=AdminMacroRead, status_code=status.HTTP_201_CREATED)
def post_macro(
    payload: AdminMacroCreate,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> AdminMacroRead:
    return admin_crud.create_macro_indicator(db, payload, current_user)


@router.put("/macro/{macro_id}", response_model=AdminMacroRead)
def put_macro(
    macro_id: int,
    payload: AdminMacroUpdate,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> AdminMacroRead:
    return admin_crud.update_macro_indicator(db, macro_id, payload, current_user)


@router.delete("/macro/{macro_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_macro(
    macro_id: int,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> Response:
    admin_crud.delete_macro_indicator(db, macro_id, current_user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# --- Alert Thresholds ---


@router.get("/thresholds", response_model=list[AdminThresholdRead])
def get_thresholds(
    _current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> list[AdminThresholdRead]:
    return admin_crud.list_thresholds(db)


@router.post("/thresholds", response_model=AdminThresholdRead, status_code=status.HTTP_201_CREATED)
def post_threshold(
    payload: AdminThresholdCreate,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> AdminThresholdRead:
    return admin_crud.create_threshold(db, payload, current_user)


@router.put("/thresholds/{threshold_id}", response_model=AdminThresholdRead)
def put_threshold(
    threshold_id: int,
    payload: AdminThresholdUpdate,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> AdminThresholdRead:
    return admin_crud.update_threshold(db, threshold_id, payload, current_user)


@router.delete("/thresholds/{threshold_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_threshold(
    threshold_id: int,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> Response:
    admin_crud.delete_threshold(db, threshold_id, current_user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# --- Audit Logs & 1-Click Demo DB Reset ---


@router.get("/audit-logs", response_model=list[AdminAuditLogRead])
def get_audit_logs(
    limit: int = Query(default=50, ge=1, le=200),
    action: str | None = Query(default=None, max_length=64),
    _current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> list[AdminAuditLogRead]:
    return admin_crud.list_audit_logs(db, limit=limit, action=action)


@router.post("/reset-demo-db", response_model=ResetDbResponse)
def post_reset_demo_db(
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> ResetDbResponse:
    return admin_crud.reset_demo_database(db, current_user)
