"""Unified multi-entity search service across Companies, Anomalies, Scenarios, and Reports."""

from __future__ import annotations

import re

from fastapi import HTTPException, status
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app.models.entities import Anomaly, Company, Report, Scenario
from app.schemas.search import ALL_ENTITY_TYPES, EntityType, GlobalSearchResponse, SearchHit
from app.services.content_i18n import (
    SupportedLocale,
    localize_anomaly_fields,
    localize_product_line,
    localize_region,
    localize_report_fields,
    localize_scenario_fields,
)

_RU_WORD_RE = re.compile(r"[а-яё]+")
_RU_ENDINGS = (
    "иями",
    "ями",
    "ами",
    "ией",
    "иям",
    "иях",
    "ой",
    "ей",
    "ии",
    "ия",
    "ию",
    "ие",
    "ов",
    "ев",
    "ам",
    "ям",
    "ах",
    "ях",
    "ом",
    "ем",
    "а",
    "я",
    "у",
    "ю",
    "ы",
    "и",
    "е",
    "о",
    "ь",
)

_RU_BADGE_ALIASES: dict[str, str] = {
    "critical": "критический",
    "high": "высокий",
    "medium": "средний",
    "low": "низкий",
    "moderate": "умеренный",
    "elevated": "повышенный",
    "open": "открыто",
    "investigating": "расследование",
    "mitigated": "устранено",
    "dismissed": "отклонено",
    "published": "опубликован",
    "draft": "черновик",
    "archived": "архив",
}


def _truncate(text: str, max_len: int = 180) -> str:
    cleaned = " ".join(text.split())
    if len(cleaned) <= max_len:
        return cleaned
    return f"{cleaned[: max_len - 1].rstrip()}…"


def _escape_like(value: str) -> str:
    return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def _stem_ru_token(token: str) -> str:
    """Return a lightweight Russian stem for case-insensitive inflection matching."""
    if len(token) < 5:
        return token
    for suffix in _RU_ENDINGS:
        if token.endswith(suffix) and len(token) - len(suffix) >= 4:
            return token[: -len(suffix)]
    return token


def _matches_localized_query(fields: list[str], cleaned_query: str) -> bool:
    """Match a search query against raw and localized text with Cyrillic case-folding & light stemming."""
    query_cf = cleaned_query.casefold()
    haystack = " ".join(part for part in fields if part).casefold()
    if query_cf in haystack:
        return True

    # Support Russian inflectional matching (e.g. "маржа" -> "маржи", "инфляция" -> "инфляции")
    ru_tokens = _RU_WORD_RE.findall(query_cf)
    if not ru_tokens:
        return False

    haystack_words = _RU_WORD_RE.findall(haystack)
    if not haystack_words:
        return False

    for token in ru_tokens:
        if token in haystack:
            continue
        stem = _stem_ru_token(token)
        if not any(word.startswith(stem) for word in haystack_words):
            return False
    return True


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
            route_path=f"/dashboard?company_id={c.id}",
            meta=c.headquarters,
        )
        for c in rows
    ]


def _search_anomalies(
    db: Session,
    pattern: str | None,
    *,
    cleaned_query: str = "",
    locale: SupportedLocale = "en",
) -> list[SearchHit]:
    query = db.query(Anomaly, Company.name, Company.ticker).join(Company, Anomaly.company_id == Company.id)
    if locale != "ru":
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
                route_path=f"/anomalies?company_id={a.company_id}&anomaly_id={a.id}",
                meta=f"{company_name} · {a.region} · {a.product_line} · {a.period_date.isoformat()}",
            )
            for a, company_name, _ticker in rows
        ]

    rows = query.order_by(Anomaly.period_date.desc(), Anomaly.id.desc()).all()
    hits: list[SearchHit] = []
    for a, company_name, ticker in rows:
        loc_title, loc_summary, loc_notes = localize_anomaly_fields(
            a.title,
            a.summary,
            a.resolution_notes,
            "ru",
        )
        loc_region = localize_region(a.region, "ru")
        loc_product = localize_product_line(a.product_line, "ru")
        if cleaned_query and not _matches_localized_query(
            [
                a.title,
                a.summary,
                a.region,
                a.product_line,
                a.metric_name,
                a.severity,
                a.status,
                a.resolution_notes,
                company_name,
                ticker,
                loc_title,
                loc_summary,
                loc_notes,
                loc_region,
                loc_product,
                _RU_BADGE_ALIASES.get(a.severity, ""),
                _RU_BADGE_ALIASES.get(a.status, ""),
            ],
            cleaned_query,
        ):
            continue
        hits.append(
            SearchHit(
                entity_type="anomalies",
                entity_id=a.id,
                title=loc_title,
                subtitle=_truncate(loc_summary),
                badge=a.severity,
                route_path=f"/anomalies?company_id={a.company_id}&anomaly_id={a.id}",
                meta=f"{company_name} · {loc_region} · {loc_product} · {a.period_date.isoformat()}",
            )
        )
    return hits


def _search_scenarios(
    db: Session,
    pattern: str | None,
    *,
    cleaned_query: str = "",
    locale: SupportedLocale = "en",
) -> list[SearchHit]:
    query = db.query(Scenario, Company.name, Company.ticker).join(Company, Scenario.company_id == Company.id)
    if locale != "ru":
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
                route_path=f"/scenarios?company_id={s.company_id}&scenario_id={s.id}",
                meta=f"{company_name} · {s.horizon_months}m",
            )
            for s, company_name, _ticker in rows
        ]

    rows = query.order_by(Scenario.updated_at.desc(), Scenario.id.desc()).all()
    hits: list[SearchHit] = []
    for s, company_name, ticker in rows:
        loc_name, loc_desc = localize_scenario_fields(s.name, s.description, "ru")
        if cleaned_query and not _matches_localized_query(
            [
                s.name,
                s.description,
                s.breakeven_risk_level,
                company_name,
                ticker,
                loc_name,
                loc_desc,
                _RU_BADGE_ALIASES.get(s.breakeven_risk_level, ""),
            ],
            cleaned_query,
        ):
            continue
        hits.append(
            SearchHit(
                entity_type="scenarios",
                entity_id=s.id,
                title=loc_name,
                subtitle=_truncate(loc_desc) if loc_desc else f"{company_name} · {s.horizon_months} мес.",
                badge=s.breakeven_risk_level,
                route_path=f"/scenarios?company_id={s.company_id}&scenario_id={s.id}",
                meta=f"{company_name} · {s.horizon_months} мес.",
            )
        )
    return hits


def _search_reports(
    db: Session,
    pattern: str | None,
    *,
    cleaned_query: str = "",
    locale: SupportedLocale = "en",
    viewer_role: str = "executive",
) -> list[SearchHit]:
    query = db.query(Report, Company.name, Company.ticker).join(Company, Report.company_id == Company.id)
    if viewer_role == "executive":
        query = query.filter(Report.status == "published")
    if locale != "ru":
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
                route_path=f"/reports?company_id={r.company_id}&report_id={r.id}",
                meta=f"{company_name} · {r.updated_at.strftime('%Y-%m-%d')}",
            )
            for r, company_name, _ticker in rows
        ]

    rows = query.order_by(Report.updated_at.desc(), Report.id.desc()).all()
    hits: list[SearchHit] = []
    for r, company_name, ticker in rows:
        loc_title, loc_summary, loc_md = localize_report_fields(
            r.title,
            r.executive_summary,
            r.content_markdown,
            "ru",
        )
        if cleaned_query and not _matches_localized_query(
            [
                r.title,
                r.executive_summary,
                r.content_markdown,
                r.status,
                company_name,
                ticker,
                loc_title,
                loc_summary,
                loc_md,
                _RU_BADGE_ALIASES.get(r.status, ""),
            ],
            cleaned_query,
        ):
            continue
        hits.append(
            SearchHit(
                entity_type="reports",
                entity_id=r.id,
                title=loc_title,
                subtitle=_truncate(loc_summary),
                badge=r.status,
                route_path=f"/reports?company_id={r.company_id}&report_id={r.id}",
                meta=f"{company_name} · {r.updated_at.strftime('%Y-%m-%d')}",
            )
        )
    return hits


def execute_global_search(
    db: Session,
    *,
    q: str = "",
    types_param: str | None = None,
    limit: int = 20,
    locale: SupportedLocale = "en",
    viewer_role: str = "executive",
) -> GlobalSearchResponse:
    selected_types = parse_entity_types(types_param)
    cleaned_query = q.strip()
    pattern = f"%{_escape_like(cleaned_query.lower())}%" if cleaned_query else None

    hits_by_type: dict[EntityType, list[SearchHit]] = {
        "companies": _search_companies(db, pattern),
        "anomalies": _search_anomalies(db, pattern, cleaned_query=cleaned_query, locale=locale),
        "scenarios": _search_scenarios(db, pattern, cleaned_query=cleaned_query, locale=locale),
        "reports": _search_reports(
            db,
            pattern,
            cleaned_query=cleaned_query,
            locale=locale,
            viewer_role=viewer_role,
        ),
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
