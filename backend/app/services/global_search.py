"""Unified multi-entity search service across Companies, Anomalies, Scenarios, and Reports."""

from __future__ import annotations

from fastapi import HTTPException, status
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app.models.entities import Anomaly, Company, Report, Scenario
from app.schemas.search import ALL_ENTITY_TYPES, EntityType, GlobalSearchResponse, SearchHit


def _truncate(text: str, max_len: int = 180) -> str:
    cleaned = " ".join(text.split())
    if len(cleaned) <= max_len:
        return cleaned
    return f"{cleaned[: max_len - 1].rstrip()}…"


def _escape_like(value: str) -> str:
    return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def parse_entity_types(types_param: str | None) -> list[EntityType]:
    if not types_param or not types_param.strip():
        return list(ALL_ENTITY_TYPES)

    selected: list[EntityType] = []
    seen: set[str] = set()
    invalid: list[str] = []

    for raw in types_param.split(","):
        token = raw.strip().lower()
        if not token:
            continue
        if token not in ALL_ENTITY_TYPES:
            invalid.append(token)
            continue
        if token not in seen:
            seen.add(token)
            selected.append(token)  # type: ignore[arg-type]

    if invalid:
        allowed = ", ".join(ALL_ENTITY_TYPES)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported entity types: {', '.join(invalid)}. Allowed: {allowed}.",
        )

    return selected or list(ALL_ENTITY_TYPES)


def _search_companies(db: Session, pattern: str | None) -> list[SearchHit]:
    query = db.query(Company)
    if pattern:
        query = query.filter(
            or_(
                func.lower(Company.name).like(pattern, escape="\\"),
                func.lower(Company.ticker).like(pattern, escape="\\"),
                func.lower(Company.slug).like(pattern, escape="\\"),
                func.lower(Company.sector).like(pattern, escape="\\"),
                func.lower(Company.headquarters).like(pattern, escape="\\"),
            )
        )
    rows = query.order_by(Company.is_primary.desc(), Company.name.asc()).all()
    return [
        SearchHit(
            entity_type="companies",
            entity_id=c.id,
            title=c.name,
            subtitle=f"{c.ticker} · {c.sector} · {c.headquarters}",
            badge=c.ticker,
            route_path="/dashboard",
            meta=c.headquarters,
        )
        for c in rows
    ]


def _search_anomalies(db: Session, pattern: str | None) -> list[SearchHit]:
    query = db.query(Anomaly, Company.name, Company.ticker).join(Company, Anomaly.company_id == Company.id)
    if pattern:
        query = query.filter(
            or_(
                func.lower(Anomaly.title).like(pattern, escape="\\"),
                func.lower(Anomaly.summary).like(pattern, escape="\\"),
                func.lower(Anomaly.region).like(pattern, escape="\\"),
                func.lower(Anomaly.product_line).like(pattern, escape="\\"),
                func.lower(Anomaly.metric_name).like(pattern, escape="\\"),
                func.lower(Anomaly.severity).like(pattern, escape="\\"),
                func.lower(Anomaly.status).like(pattern, escape="\\"),
                func.lower(Anomaly.resolution_notes).like(pattern, escape="\\"),
                func.lower(Company.name).like(pattern, escape="\\"),
                func.lower(Company.ticker).like(pattern, escape="\\"),
            )
        )
    rows = query.order_by(Anomaly.period_date.desc(), Anomaly.id.desc()).all()
    return [
        SearchHit(
            entity_type="anomalies",
            entity_id=a.id,
            title=a.title,
            subtitle=_truncate(a.summary),
            badge=a.severity,
            route_path="/anomalies",
            meta=f"{company_name} · {a.region} · {a.product_line} · {a.period_date.isoformat()}",
        )
        for a, company_name, _ticker in rows
    ]


def _search_scenarios(db: Session, pattern: str | None) -> list[SearchHit]:
    query = db.query(Scenario, Company.name, Company.ticker).join(Company, Scenario.company_id == Company.id)
    if pattern:
        query = query.filter(
            or_(
                func.lower(Scenario.name).like(pattern, escape="\\"),
                func.lower(Scenario.description).like(pattern, escape="\\"),
                func.lower(Scenario.breakeven_risk_level).like(pattern, escape="\\"),
                func.lower(Company.name).like(pattern, escape="\\"),
                func.lower(Company.ticker).like(pattern, escape="\\"),
            )
        )
    rows = query.order_by(Scenario.updated_at.desc(), Scenario.id.desc()).all()
    return [
        SearchHit(
            entity_type="scenarios",
            entity_id=s.id,
            title=s.name,
            subtitle=_truncate(s.description) if s.description else f"{company_name} · {s.horizon_months}m",
            badge=s.breakeven_risk_level,
            route_path="/scenarios",
            meta=f"{company_name} · {s.horizon_months}m",
        )
        for s, company_name, _ticker in rows
    ]


def _search_reports(db: Session, pattern: str | None) -> list[SearchHit]:
    query = db.query(Report, Company.name, Company.ticker).join(Company, Report.company_id == Company.id)
    if pattern:
        query = query.filter(
            or_(
                func.lower(Report.title).like(pattern, escape="\\"),
                func.lower(Report.executive_summary).like(pattern, escape="\\"),
                func.lower(Report.content_markdown).like(pattern, escape="\\"),
                func.lower(Report.status).like(pattern, escape="\\"),
                func.lower(Company.name).like(pattern, escape="\\"),
                func.lower(Company.ticker).like(pattern, escape="\\"),
            )
        )
    rows = query.order_by(Report.updated_at.desc(), Report.id.desc()).all()
    return [
        SearchHit(
            entity_type="reports",
            entity_id=r.id,
            title=r.title,
            subtitle=_truncate(r.executive_summary),
            badge=r.status,
            route_path="/reports",
            meta=f"{company_name} · {r.updated_at.strftime('%Y-%m-%d')}",
        )
        for r, company_name, _ticker in rows
    ]


def execute_global_search(
    db: Session,
    *,
    q: str = "",
    types_param: str | None = None,
    limit: int = 20,
) -> GlobalSearchResponse:
    selected_types = parse_entity_types(types_param)
    cleaned_query = q.strip()
    pattern = f"%{_escape_like(cleaned_query.lower())}%" if cleaned_query else None

    hits_by_type: dict[EntityType, list[SearchHit]] = {
        "companies": _search_companies(db, pattern),
        "anomalies": _search_anomalies(db, pattern),
        "scenarios": _search_scenarios(db, pattern),
        "reports": _search_reports(db, pattern),
    }

    counts_by_type: dict[str, int] = {
        entity_type: len(hits_by_type[entity_type]) for entity_type in ALL_ENTITY_TYPES
    }

    total_hits = sum(counts_by_type[t] for t in selected_types)

    # Interleave results across selected entity types so all matching categories appear within limit
    results: list[SearchHit] = []
    if len(selected_types) == 1:
        results = hits_by_type[selected_types[0]][:limit]
    else:
        queues = [list(hits_by_type[t]) for t in selected_types]
        while len(results) < limit and any(queues):
            for queue in queues:
                if queue and len(results) < limit:
                    results.append(queue.pop(0))

    return GlobalSearchResponse(
        query=cleaned_query,
        total_hits=total_hits,
        counts_by_type=counts_by_type,
        results=results,
    )
