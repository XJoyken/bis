"""Authentication, quick demo login, and user profile endpoints."""

from __future__ import annotations

import json

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session, joinedload

from app.core.deps import get_current_user
from app.core.runtime_flags import is_demo_login_enabled
from app.core.security import create_access_token, verify_password
from app.db.session import get_db
from app.models.entities import AuditLog, Role, User
from app.schemas.auth import (
    AuthLoginConfig,
    DemoAccountInfo,
    DemoLoginRequest,
    LoginRequest,
    ProfileUpdateRequest,
    TokenResponse,
    UserProfile,
)

router = APIRouter(prefix="/auth", tags=["auth"])

DEMO_EMAIL_BY_ROLE = {
    "executive": "ceo@stratos.local",
    "analyst": "analyst@stratos.local",
    "admin": "admin@stratos.local",
}


def _to_profile(user: User) -> UserProfile:
    return UserProfile(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        department=user.department,
        preferred_locale=user.preferred_locale,
        role_code=user.role.code,
        role_name=user.role.name,
        is_active=user.is_active,
    )


def _load_demo_accounts(db: Session) -> list[DemoAccountInfo]:
    emails = list(DEMO_EMAIL_BY_ROLE.values())
    users = (
        db.query(User)
        .options(joinedload(User.role))
        .filter(User.email.in_(emails), User.is_active.is_(True))
        .all()
    )
    order = {"executive": 0, "analyst": 1, "admin": 2}
    users.sort(key=lambda u: order.get(u.role.code, 99))
    return [
        DemoAccountInfo(
            role_code=u.role.code,
            role_name=u.role.name,
            email=u.email,
            full_name=u.full_name,
            department=u.department,
        )
        for u in users
    ]


@router.get("/login-config", response_model=AuthLoginConfig)
def get_login_config(response: Response, db: Session = Depends(get_db)) -> AuthLoginConfig:
    response.headers["Cache-Control"] = "no-store"
    enabled = is_demo_login_enabled()
    return AuthLoginConfig(
        demo_login_enabled=enabled,
        demo_accounts=_load_demo_accounts(db) if enabled else [],
    )


@router.get("/demo-accounts", response_model=list[DemoAccountInfo])
def list_demo_accounts(response: Response, db: Session = Depends(get_db)) -> list[DemoAccountInfo]:
    response.headers["Cache-Control"] = "no-store"
    if not is_demo_login_enabled():
        return []
    return _load_demo_accounts(db)


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> TokenResponse:
    user = (
        db.query(User)
        .options(joinedload(User.role))
        .filter(User.email == payload.email.lower().strip())
        .first()
    )
    if user is None or not user.is_active or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    db.add(
        AuditLog(
            actor_id=user.id,
            action="LOGIN",
            entity_type="user",
            entity_id=str(user.id),
            details_json=json.dumps({"role": user.role.code}),
        )
    )
    db.commit()

    token = create_access_token(user.id, user.role.code, user.email)
    return TokenResponse(access_token=token, user=_to_profile(user))


@router.post("/demo-login", response_model=TokenResponse)
def demo_login(payload: DemoLoginRequest, db: Session = Depends(get_db)) -> TokenResponse:
    if not is_demo_login_enabled():
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Quick demo login is currently disabled.",
        )

    target_email = DEMO_EMAIL_BY_ROLE[payload.role]
    user = (
        db.query(User)
        .options(joinedload(User.role))
        .join(Role)
        .filter(User.email == target_email, User.is_active.is_(True))
        .first()
    )
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Demo account for role '{payload.role}' not found.",
        )

    db.add(
        AuditLog(
            actor_id=user.id,
            action="DEMO_LOGIN",
            entity_type="user",
            entity_id=str(user.id),
            details_json=json.dumps({"role": user.role.code}),
        )
    )
    db.commit()

    token = create_access_token(user.id, user.role.code, user.email)
    return TokenResponse(access_token=token, user=_to_profile(user))


@router.get("/me", response_model=UserProfile)
def read_me(current_user: User = Depends(get_current_user)) -> UserProfile:
    return _to_profile(current_user)


@router.patch("/me", response_model=UserProfile)
def update_me(
    payload: ProfileUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserProfile:
    if payload.full_name is not None:
        current_user.full_name = payload.full_name.strip()
    if payload.department is not None:
        current_user.department = payload.department.strip()
    if payload.preferred_locale is not None:
        current_user.preferred_locale = payload.preferred_locale

    db.add(current_user)
    db.commit()
    db.refresh(current_user)
    return _to_profile(current_user)
