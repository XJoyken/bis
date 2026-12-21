"""Anomaly detection and risk triage endpoints (WP-02)."""

from __future__ import annotations

import json
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session, joinedload

from app.core.deps import get_current_user, require_roles
from app.db.session import get_db
from app.models.entities import Anomaly, AuditLog, Company, Role, User
from app.schemas.anomalies import (
    AnomalyItem,
    AnomalyListResponse,
    AnomalyScanRequest,
    AnomalyScanResponse,
    AnomalyUpdateRequest,
    AssignableAnalyst,
)
from app.services.anomaly_detector import run_anomaly_scan
from app.services.content_i18n import SupportedLocale, localize_anomaly_fields

router = APIRouter(prefix="/anomalies", tags=["anomalies"])

SEVERITY_KEYS = ("critical", "high", "medium", "low")
STATUS_KEYS = ("open", "investigating", "mitigated", "dismissed")


def _serialize_anomaly(
    anomaly: Anomaly,
    companies_by_id: dict[int, Company],
    users_by_id: dict[int, User],
    locale: SupportedLocale = "en",
) -> AnomalyItem:
    company = companies_by_id.get(anomaly.company_id)
    assignee = users_by_id.get(anomaly.assigned_to_id) if anomaly.assigned_to_id is not None else None
    title, summary, resolution_notes = localize_anomaly_fields(
        anomaly.title,
        anomaly.summary,
        anomaly.resolution_notes,
        locale,
    )
    return AnomalyItem(
        id=anomaly.id,
        company_id=anomaly.company_id,
        company_name=company.name if company else "Unknown",
        company_ticker=company.ticker if company else "N/A",
        financial_record_id=anomaly.financial_record_id,
        assigned_to_id=anomaly.assigned_to_id,
        assigned_to_name=assignee.full_name if assignee else None,
        period_date=anomaly.period_date,
        region=anomaly.region,
        product_line=anomaly.product_line,
        metric_name=anomaly.metric_name,
        actual_value=anomaly.actual_value,
        expected_value=anomaly.expected_value,
        anomaly_score=anomaly.anomaly_score,
        detection_method=anomaly.detection_method,
        severity=anomaly.severity,  # type: ignore[arg-type]
        status=anomaly.status,  # type: ignore[arg-type]
        title=title,
        summary=summary,
        resolution_notes=resolution_notes,
        detected_at=anomaly.detected_at,
        updated_at=anomaly.updated_at,
    )


@router.get("/status")
def anomalies_module_status(_current_user: User = Depends(get_current_user)) -> dict[str, str]:
    return {"module": "anomalies", "work_package": "WP-02", "status": "active"}


@router.get("", response_model=AnomalyListResponse)
def list_anomalies(
    company_id: int | None = Query(default=None),
    severity: Literal["low", "medium", "high", "critical"] | None = Query(default=None),
    status_filter: Literal["open", "investigating", "mitigated", "dismissed"] | None = Query(
        default=None, alias="status"
    ),
    locale: SupportedLocale = Query(default="en"),
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
) -> AnomalyListResponse:
    base_query = db.query(Anomaly)
    if company_id is not None:
        base_query = base_query.filter(Anomaly.company_id == company_id)

    scoped_rows = base_query.all()
    counts_by_severity = {k: 0 for k in SEVERITY_KEYS}
    counts_by_status = {k: 0 for k in STATUS_KEYS}
    for row in scoped_rows:
        if row.severity in counts_by_severity:
            counts_by_severity[row.severity] += 1
        if row.status in counts_by_status:
            counts_by_status[row.status] += 1

    filtered_query = base_query
    if severity is not None:
        filtered_query = filtered_query.filter(Anomaly.severity == severity)
    if status_filter is not None:
        filtered_query = filtered_query.filter(Anomaly.status == status_filter)

    anomalies = (
        filtered_query.order_by(Anomaly.period_date.desc(), Anomaly.detected_at.desc(), Anomaly.id.desc())
        .all()
    )

    companies_by_id = {c.id: c for c in db.query(Company).all()}
    users_by_id = {u.id: u for u in db.query(User).options(joinedload(User.role)).all()}

    assignable = [
        AssignableAnalyst(
            id=u.id,
            full_name=u.full_name,
            email=u.email,
            role_code=u.role.code if u.role else "",
            department=u.department,
        )
        for u in db.query(User)
        .join(Role)
        .options(joinedload(User.role))
        .filter(User.is_active.is_(True), Role.code.in_(["analyst", "admin"]))
        .order_by(User.full_name.asc())
        .all()
    ]

    return AnomalyListResponse(
        items=[_serialize_anomaly(a, companies_by_id, users_by_id, locale) for a in anomalies],
        counts_by_severity=counts_by_severity,
        counts_by_status=counts_by_status,
        assignable_analysts=assignable,
    )


@router.post("/scan", response_model=AnomalyScanResponse)
def scan_anomalies(
    payload: AnomalyScanRequest | None = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("analyst", "admin")),
) -> AnomalyScanResponse:
    req = payload or AnomalyScanRequest()
    if req.company_id is not None:
        company = db.query(Company).filter(Company.id == req.company_id).first()
        if company is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Company {req.company_id} not found.",
            )

    scanned_records, new_anomalies, total_open_anomalies = run_anomaly_scan(
        db,
        actor_id=current_user.id,
        company_id=req.company_id,
    )
    return AnomalyScanResponse(
        scanned_records=scanned_records,
        new_anomalies=new_anomalies,
        total_open_anomalies=total_open_anomalies,
    )


@router.patch("/{anomaly_id}", response_model=AnomalyItem)
def triage_anomaly(
    anomaly_id: int,
    payload: AnomalyUpdateRequest,
    locale: SupportedLocale = Query(default="en"),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("analyst", "admin")),
) -> AnomalyItem:
    anomaly = db.query(Anomaly).filter(Anomaly.id == anomaly_id).first()
    if anomaly is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Anomaly {anomaly_id} not found.",
        )

    changes: dict[str, object] = {}

    if "status" in payload.model_fields_set and payload.status is not None:
        changes["previous_status"] = anomaly.status
        anomaly.status = payload.status
        changes["status"] = payload.status

    if "assigned_to_id" in payload.model_fields_set:
        if payload.assigned_to_id is not None:
            assignee = (
                db.query(User)
                .options(joinedload(User.role))
                .filter(User.id == payload.assigned_to_id, User.is_active.is_(True))
                .first()
            )
            if assignee is None:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"Assignee user {payload.assigned_to_id} not found or inactive.",
                )
        anomaly.assigned_to_id = payload.assigned_to_id
        changes["assigned_to_id"] = payload.assigned_to_id

    if "resolution_notes" in payload.model_fields_set and payload.resolution_notes is not None:
        anomaly.resolution_notes = payload.resolution_notes.strip()
        changes["resolution_notes_length"] = len(anomaly.resolution_notes)

    db.add(
        AuditLog(
            actor_id=current_user.id,
            action="ANOMALY_TRIAGE",
            entity_type="anomaly",
            entity_id=str(anomaly.id),
            details_json=json.dumps(changes),
        )
    )
    db.commit()
    db.refresh(anomaly)

    companies_by_id = {c.id: c for c in db.query(Company).filter(Company.id == anomaly.company_id).all()}
    users_by_id: dict[int, User] = {}
    if anomaly.assigned_to_id is not None:
        assignee_row = db.query(User).filter(User.id == anomaly.assigned_to_id).first()
        if assignee_row:
            users_by_id[assignee_row.id] = assignee_row

    return _serialize_anomaly(anomaly, companies_by_id, users_by_id, locale)
