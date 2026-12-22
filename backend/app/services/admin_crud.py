"""Admin Panel CRUD, Audit Log, and 1-Click Demo DB Reset services (DEMO-04)."""

from __future__ import annotations

import json
import re
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.core.security import hash_password
from app.db.seed import reset_and_seed_db
from app.models.entities import (
    AlertThreshold,
    AuditLog,
    Company,
    MacroIndicator,
    Role,
    User,
    utcnow,
)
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
    ResetDbCounts,
    ResetDbResponse,
    RoleRead,
)


def _record_audit(
    db: Session,
    *,
    actor_id: int | None,
    action: str,
    entity_type: str,
    entity_id: str | int,
    details: dict[str, Any],
) -> None:
    db.add(
        AuditLog(
            actor_id=actor_id,
            action=action,
            entity_type=entity_type,
            entity_id=str(entity_id),
            details_json=json.dumps(details, default=str),
        )
    )


def _slugify(name: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", name.strip().lower()).strip("-")
    return slug or "company"


def _to_user_read(user: User) -> AdminUserRead:
    return AdminUserRead(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        department=user.department,
        preferred_locale=user.preferred_locale,
        role_id=user.role_id,
        role_code=user.role.code if user.role else "",
        role_name=user.role.name if user.role else "",
        is_active=user.is_active,
        created_at=user.created_at,
    )


def _count_active_admins(db: Session, *, exclude_user_id: int | None = None) -> int:
    query = (
        db.query(User)
        .join(Role, User.role_id == Role.id)
        .filter(Role.code == "admin", User.is_active.is_(True))
    )
    if exclude_user_id is not None:
        query = query.filter(User.id != exclude_user_id)
    return query.count()


# --- Roles ---


def list_roles(db: Session) -> list[RoleRead]:
    rows = db.query(Role).order_by(Role.id.asc()).all()
    return [RoleRead.model_validate(r) for r in rows]


# --- Users CRUD ---


def list_users(db: Session) -> list[AdminUserRead]:
    rows = db.query(User).options(joinedload(User.role)).order_by(User.id.asc()).all()
    return [_to_user_read(u) for u in rows]


def create_user(db: Session, payload: AdminUserCreate, actor: User) -> AdminUserRead:
    normalized_email = payload.email.strip().lower()
    if db.query(User).filter(User.email == normalized_email).first() is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"User with email '{normalized_email}' already exists.",
        )

    role = db.query(Role).filter(Role.code == payload.role_code).first()
    if role is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Role '{payload.role_code}' does not exist.",
        )

    user = User(
        role_id=role.id,
        email=normalized_email,
        password_hash=hash_password(payload.password),
        full_name=payload.full_name.strip(),
        department=payload.department.strip(),
        preferred_locale=payload.preferred_locale,
        is_active=payload.is_active,
    )
    db.add(user)
    db.flush()

    _record_audit(
        db,
        actor_id=actor.id,
        action="USER_CREATE",
        entity_type="user",
        entity_id=user.id,
        details={"email": user.email, "role_code": role.code, "is_active": user.is_active},
    )
    db.commit()
    db.refresh(user)
    user.role = role
    return _to_user_read(user)


def update_user(db: Session, user_id: int, payload: AdminUserUpdate, actor: User) -> AdminUserRead:
    user = db.query(User).options(joinedload(User.role)).filter(User.id == user_id).first()
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")

    changes: dict[str, Any] = {}
    current_role_code = user.role.code if user.role else ""
    next_role_code = payload.role_code if payload.role_code is not None else current_role_code
    next_active = payload.is_active if payload.is_active is not None else user.is_active

    if user.id == actor.id and (next_role_code != "admin" or not next_active):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot demote or deactivate your own active administrator account.",
        )

    if current_role_code == "admin" and user.is_active and (next_role_code != "admin" or not next_active):
        if _count_active_admins(db, exclude_user_id=user.id) == 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cannot demote or deactivate the last active administrator.",
            )

    if payload.full_name is not None:
        user.full_name = payload.full_name.strip()
        changes["full_name"] = user.full_name
    if payload.department is not None:
        user.department = payload.department.strip()
        changes["department"] = user.department
    if payload.preferred_locale is not None:
        user.preferred_locale = payload.preferred_locale
        changes["preferred_locale"] = user.preferred_locale
    if payload.is_active is not None:
        user.is_active = payload.is_active
        changes["is_active"] = user.is_active
    if payload.role_code is not None and payload.role_code != current_role_code:
        role = db.query(Role).filter(Role.code == payload.role_code).first()
        if role is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Role '{payload.role_code}' does not exist.",
            )
        user.role_id = role.id
        user.role = role
        changes["role_code"] = role.code
    if payload.password is not None:
        user.password_hash = hash_password(payload.password)
        changes["password_updated"] = True

    _record_audit(
        db,
        actor_id=actor.id,
        action="USER_UPDATE",
        entity_type="user",
        entity_id=user.id,
        details={"email": user.email, "changes": changes},
    )
    db.commit()
    db.refresh(user)
    return _to_user_read(user)


def delete_user(db: Session, user_id: int, actor: User) -> None:
    user = db.query(User).options(joinedload(User.role)).filter(User.id == user_id).first()
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")

    if user.id == actor.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot delete your own administrator account.",
        )

    if user.role and user.role.code == "admin" and user.is_active:
        if _count_active_admins(db, exclude_user_id=user.id) == 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cannot delete the last active administrator.",
            )

    deleted_email = user.email
    deleted_role = user.role.code if user.role else ""
    db.delete(user)
    _record_audit(
        db,
        actor_id=actor.id,
        action="USER_DELETE",
        entity_type="user",
        entity_id=user_id,
        details={"email": deleted_email, "role_code": deleted_role},
    )
    db.commit()


# --- Companies CRUD ---


def list_companies(db: Session) -> list[AdminCompanyRead]:
    rows = db.query(Company).order_by(Company.is_primary.desc(), Company.id.asc()).all()
    return [AdminCompanyRead.model_validate(c) for c in rows]


def _resolve_unique_slug(db: Session, requested_slug: str | None, name: str) -> str:
    if requested_slug:
        cleaned = requested_slug.strip().lower()
        if db.query(Company).filter(Company.slug == cleaned).first() is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Company slug '{cleaned}' already exists.",
            )
        return cleaned

    base = _slugify(name)[:56]
    candidate = base
    suffix = 2
    while db.query(Company).filter(Company.slug == candidate).first() is not None:
        candidate = f"{base}-{suffix}"
        suffix += 1
    return candidate


def create_company(db: Session, payload: AdminCompanyCreate, actor: User) -> AdminCompanyRead:
    slug = _resolve_unique_slug(db, payload.slug, payload.name)
    if payload.is_primary:
        db.query(Company).filter(Company.is_primary.is_(True)).update({"is_primary": False})

    comp = Company(
        slug=slug,
        name=payload.name.strip(),
        ticker=payload.ticker.strip().upper(),
        sector=payload.sector.strip(),
        headquarters=payload.headquarters.strip(),
        is_primary=payload.is_primary,
        brand_color=payload.brand_color.lower(),
    )
    db.add(comp)
    db.flush()

    _record_audit(
        db,
        actor_id=actor.id,
        action="COMPANY_CRUD",
        entity_type="company",
        entity_id=comp.id,
        details={"op": "create", "slug": comp.slug, "name": comp.name, "ticker": comp.ticker},
    )
    db.commit()
    db.refresh(comp)
    return AdminCompanyRead.model_validate(comp)


def update_company(
    db: Session, company_id: int, payload: AdminCompanyUpdate, actor: User
) -> AdminCompanyRead:
    comp = db.query(Company).filter(Company.id == company_id).first()
    if comp is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Company not found.")

    if payload.slug is not None:
        cleaned_slug = payload.slug.strip().lower()
        if cleaned_slug != comp.slug:
            exists = (
                db.query(Company)
                .filter(Company.slug == cleaned_slug, Company.id != comp.id)
                .first()
            )
            if exists is not None:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"Company slug '{cleaned_slug}' already exists.",
                )
            comp.slug = cleaned_slug

    if payload.is_primary and not comp.is_primary:
        db.query(Company).filter(Company.id != comp.id, Company.is_primary.is_(True)).update(
            {"is_primary": False}
        )

    comp.name = payload.name.strip()
    comp.ticker = payload.ticker.strip().upper()
    comp.sector = payload.sector.strip()
    comp.headquarters = payload.headquarters.strip()
    comp.is_primary = payload.is_primary
    comp.brand_color = payload.brand_color.lower()

    _record_audit(
        db,
        actor_id=actor.id,
        action="COMPANY_CRUD",
        entity_type="company",
        entity_id=comp.id,
        details={"op": "update", "slug": comp.slug, "name": comp.name, "ticker": comp.ticker},
    )
    db.commit()
    db.refresh(comp)
    return AdminCompanyRead.model_validate(comp)


def delete_company(db: Session, company_id: int, actor: User) -> None:
    comp = db.query(Company).filter(Company.id == company_id).first()
    if comp is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Company not found.")

    if comp.is_primary:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot delete the primary company. Designate another primary company first.",
        )

    details = {"op": "delete", "slug": comp.slug, "name": comp.name, "ticker": comp.ticker}
    db.delete(comp)
    _record_audit(
        db,
        actor_id=actor.id,
        action="COMPANY_CRUD",
        entity_type="company",
        entity_id=company_id,
        details=details,
    )
    db.commit()


# --- Macro Indicators CRUD ---


def list_macro_indicators(
    db: Session,
    *,
    series_code: str | None = None,
    limit: int = 80,
) -> list[AdminMacroRead]:
    query = db.query(MacroIndicator)
    if series_code and series_code.strip():
        query = query.filter(MacroIndicator.series_code == series_code.strip().upper())
    rows = (
        query.order_by(MacroIndicator.period_date.desc(), MacroIndicator.series_code.asc())
        .limit(limit)
        .all()
    )
    return [AdminMacroRead.model_validate(m) for m in rows]


def create_macro_indicator(db: Session, payload: AdminMacroCreate, actor: User) -> AdminMacroRead:
    code = payload.series_code.strip().upper()
    dup = (
        db.query(MacroIndicator)
        .filter(MacroIndicator.period_date == payload.period_date, MacroIndicator.series_code == code)
        .first()
    )
    if dup is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Macro indicator '{code}' for {payload.period_date.isoformat()} already exists.",
        )

    item = MacroIndicator(
        period_date=payload.period_date,
        series_code=code,
        indicator_name=payload.indicator_name.strip(),
        value=payload.value,
        unit=payload.unit.strip(),
        source=payload.source.strip(),
    )
    db.add(item)
    db.flush()

    _record_audit(
        db,
        actor_id=actor.id,
        action="MACRO_CREATE",
        entity_type="macro_indicator",
        entity_id=item.id,
        details={
            "series_code": item.series_code,
            "period_date": item.period_date.isoformat(),
            "value": item.value,
        },
    )
    db.commit()
    db.refresh(item)
    return AdminMacroRead.model_validate(item)


def update_macro_indicator(
    db: Session, macro_id: int, payload: AdminMacroUpdate, actor: User
) -> AdminMacroRead:
    item = db.query(MacroIndicator).filter(MacroIndicator.id == macro_id).first()
    if item is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Macro indicator not found.")

    code = payload.series_code.strip().upper()
    dup = (
        db.query(MacroIndicator)
        .filter(
            MacroIndicator.period_date == payload.period_date,
            MacroIndicator.series_code == code,
            MacroIndicator.id != item.id,
        )
        .first()
    )
    if dup is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Macro indicator '{code}' for {payload.period_date.isoformat()} already exists.",
        )

    item.period_date = payload.period_date
    item.series_code = code
    item.indicator_name = payload.indicator_name.strip()
    item.value = payload.value
    item.unit = payload.unit.strip()
    item.source = payload.source.strip()

    _record_audit(
        db,
        actor_id=actor.id,
        action="MACRO_UPDATE",
        entity_type="macro_indicator",
        entity_id=item.id,
        details={
            "series_code": item.series_code,
            "period_date": item.period_date.isoformat(),
            "value": item.value,
        },
    )
    db.commit()
    db.refresh(item)
    return AdminMacroRead.model_validate(item)


def delete_macro_indicator(db: Session, macro_id: int, actor: User) -> None:
    item = db.query(MacroIndicator).filter(MacroIndicator.id == macro_id).first()
    if item is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Macro indicator not found.")

    details = {
        "series_code": item.series_code,
        "period_date": item.period_date.isoformat(),
        "value": item.value,
    }
    db.delete(item)
    _record_audit(
        db,
        actor_id=actor.id,
        action="MACRO_DELETE",
        entity_type="macro_indicator",
        entity_id=macro_id,
        details=details,
    )
    db.commit()


# --- Alert Thresholds ---


def list_thresholds(db: Session) -> list[AdminThresholdRead]:
    rows = db.query(AlertThreshold).order_by(AlertThreshold.id.asc()).all()
    company_map = {c.id: c.name for c in db.query(Company).all()}
    user_map = {u.id: u.email for u in db.query(User).all()}
    return [
        AdminThresholdRead(
            id=t.id,
            company_id=t.company_id,
            company_name=company_map.get(t.company_id) if t.company_id is not None else None,
            metric_key=t.metric_key,
            warn_value=t.warn_value,
            critical_value=t.critical_value,
            updated_by_email=user_map.get(t.updated_by_id) if t.updated_by_id is not None else None,
            updated_at=t.updated_at,
        )
        for t in rows
    ]


def create_threshold(
    db: Session, payload: AdminThresholdCreate, actor: User
) -> AdminThresholdRead:
    metric_key = payload.metric_key.strip().lower()
    company_name: str | None = None

    if payload.company_id is not None:
        comp = db.query(Company).filter(Company.id == payload.company_id).first()
        if comp is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Company not found.",
            )
        company_name = comp.name
        dup = (
            db.query(AlertThreshold)
            .filter(
                AlertThreshold.company_id == payload.company_id,
                AlertThreshold.metric_key == metric_key,
            )
            .first()
        )
    else:
        dup = (
            db.query(AlertThreshold)
            .filter(
                AlertThreshold.company_id.is_(None),
                AlertThreshold.metric_key == metric_key,
            )
            .first()
        )

    if dup is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Alert threshold for metric '{metric_key}' already exists.",
        )

    threshold = AlertThreshold(
        company_id=payload.company_id,
        updated_by_id=actor.id,
        metric_key=metric_key,
        warn_value=payload.warn_value,
        critical_value=payload.critical_value,
    )
    db.add(threshold)
    db.flush()

    _record_audit(
        db,
        actor_id=actor.id,
        action="THRESHOLD_CREATE",
        entity_type="alert_threshold",
        entity_id=threshold.id,
        details={
            "company_id": threshold.company_id,
            "metric_key": threshold.metric_key,
            "warn_value": threshold.warn_value,
            "critical_value": threshold.critical_value,
        },
    )
    db.commit()
    db.refresh(threshold)

    return AdminThresholdRead(
        id=threshold.id,
        company_id=threshold.company_id,
        company_name=company_name,
        metric_key=threshold.metric_key,
        warn_value=threshold.warn_value,
        critical_value=threshold.critical_value,
        updated_by_email=actor.email,
        updated_at=threshold.updated_at,
    )


def update_threshold(
    db: Session, threshold_id: int, payload: AdminThresholdUpdate, actor: User
) -> AdminThresholdRead:
    threshold = db.query(AlertThreshold).filter(AlertThreshold.id == threshold_id).first()
    if threshold is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Alert threshold not found.")

    threshold.warn_value = payload.warn_value
    threshold.critical_value = payload.critical_value
    threshold.updated_by_id = actor.id
    threshold.updated_at = utcnow()

    _record_audit(
        db,
        actor_id=actor.id,
        action="THRESHOLD_UPDATE",
        entity_type="alert_threshold",
        entity_id=threshold.id,
        details={
            "metric_key": threshold.metric_key,
            "warn_value": threshold.warn_value,
            "critical_value": threshold.critical_value,
        },
    )
    db.commit()
    db.refresh(threshold)

    company_name = None
    if threshold.company_id is not None:
        comp = db.query(Company).filter(Company.id == threshold.company_id).first()
        company_name = comp.name if comp else None

    return AdminThresholdRead(
        id=threshold.id,
        company_id=threshold.company_id,
        company_name=company_name,
        metric_key=threshold.metric_key,
        warn_value=threshold.warn_value,
        critical_value=threshold.critical_value,
        updated_by_email=actor.email,
        updated_at=threshold.updated_at,
    )


def delete_threshold(db: Session, threshold_id: int, actor: User) -> None:
    threshold = db.query(AlertThreshold).filter(AlertThreshold.id == threshold_id).first()
    if threshold is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Alert threshold not found.",
        )

    details = {
        "company_id": threshold.company_id,
        "metric_key": threshold.metric_key,
        "warn_value": threshold.warn_value,
        "critical_value": threshold.critical_value,
    }
    db.delete(threshold)
    _record_audit(
        db,
        actor_id=actor.id,
        action="THRESHOLD_DELETE",
        entity_type="alert_threshold",
        entity_id=threshold_id,
        details=details,
    )
    db.commit()


# --- Audit Logs & 1-Click Demo DB Reset ---


def list_audit_logs(
    db: Session,
    *,
    limit: int = 50,
    action: str | None = None,
) -> list[AdminAuditLogRead]:
    query = db.query(AuditLog)
    if action and action.strip():
        query = query.filter(AuditLog.action == action.strip().upper())

    rows = query.order_by(AuditLog.created_at.desc(), AuditLog.id.desc()).limit(limit).all()
    user_map = {u.id: (u.email, u.full_name) for u in db.query(User).all()}

    result: list[AdminAuditLogRead] = []
    for row in rows:
        actor_email, actor_name = (
            user_map.get(row.actor_id, (None, None)) if row.actor_id is not None else (None, None)
        )
        try:
            parsed = json.loads(row.details_json) if row.details_json else {}
            details = parsed if isinstance(parsed, dict) else {"value": parsed}
        except json.JSONDecodeError:
            details = {}
        result.append(
            AdminAuditLogRead(
                id=row.id,
                actor_id=row.actor_id,
                actor_email=actor_email,
                actor_name=actor_name,
                action=row.action,
                entity_type=row.entity_type,
                entity_id=row.entity_id,
                details=details,
                created_at=row.created_at,
            )
        )
    return result


def reset_demo_database(db: Session, actor: User) -> ResetDbResponse:
    actor_email = actor.email
    counts = reset_and_seed_db(db, drop_tables=True)

    reseeded_admin = (
        db.query(User).filter(User.email == actor_email).first()
        or db.query(User).filter(User.email == "admin@stratos.local").first()
    )
    _record_audit(
        db,
        actor_id=reseeded_admin.id if reseeded_admin else None,
        action="DB_RESET",
        entity_type="database",
        entity_id="stratos",
        details=counts,
    )
    db.commit()

    return ResetDbResponse(status="ok", counts=ResetDbCounts(**counts))
