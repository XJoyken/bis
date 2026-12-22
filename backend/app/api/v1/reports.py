"""Strategic reports CRUD, MD/HTML-PDF export, and CSV financial import endpoints (WP-02)."""

from __future__ import annotations

import json
from typing import Literal

from fastapi import APIRouter, Depends, File, HTTPException, Query, Response, UploadFile, status
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, require_roles
from app.db.session import get_db
from app.models.entities import AuditLog, Company, Report, Scenario, User
from app.schemas.reports import (
    CsvImportResponse,
    ReportCreateRequest,
    ReportItem,
    ReportScenarioOption,
    ReportUpdateRequest,
)
from app.services.content_i18n import (
    SupportedLocale,
    localize_report_fields,
    localize_scenario_name,
)
from app.services.csv_importer import import_financial_csv
from app.services.report_exporter import (
    build_safe_filename,
    generate_auto_report,
    render_report_html,
)

router = APIRouter(prefix="/reports", tags=["reports"])


def _serialize_report(
    report: Report,
    companies_by_id: dict[int, Company],
    scenarios_by_id: dict[int, Scenario],
    users_by_id: dict[int, User],
    locale: SupportedLocale = "en",
) -> ReportItem:
    company = companies_by_id.get(report.company_id)
    scenario = scenarios_by_id.get(report.scenario_id) if report.scenario_id is not None else None
    author = users_by_id.get(report.author_id) if report.author_id is not None else None
    loc_title, loc_summary, loc_markdown = localize_report_fields(
        report.title,
        report.executive_summary,
        report.content_markdown,
        locale,
    )
    return ReportItem(
        id=report.id,
        company_id=report.company_id,
        company_name=company.name if company else "Unknown",
        company_ticker=company.ticker if company else "N/A",
        scenario_id=report.scenario_id,
        scenario_name=localize_scenario_name(scenario.name, locale) if scenario else None,
        author_id=report.author_id,
        author_name=author.full_name if author else None,
        title=loc_title,
        executive_summary=loc_summary,
        content_markdown=loc_markdown,
        status=report.status,  # type: ignore[arg-type]
        created_at=report.created_at,
        updated_at=report.updated_at,
    )


def _hydrate_single_report(
    db: Session,
    report: Report,
    locale: SupportedLocale = "en",
) -> ReportItem:
    companies = {c.id: c for c in db.query(Company).filter(Company.id == report.company_id).all()}
    scenarios: dict[int, Scenario] = {}
    if report.scenario_id is not None:
        sc = db.query(Scenario).filter(Scenario.id == report.scenario_id).first()
        if sc is not None:
            scenarios[sc.id] = sc
    users: dict[int, User] = {}
    if report.author_id is not None:
        author = db.query(User).filter(User.id == report.author_id).first()
        if author is not None:
            users[author.id] = author
    return _serialize_report(report, companies, scenarios, users, locale=locale)


@router.get("/status")
def reports_module_status(_current_user: User = Depends(get_current_user)) -> dict[str, str]:
    return {"module": "reports", "work_package": "WP-02", "status": "active"}


@router.get("/scenarios", response_model=list[ReportScenarioOption])
def list_linkable_scenarios(
    company_id: int | None = Query(default=None),
    locale: SupportedLocale = Query(default="en"),
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
) -> list[ReportScenarioOption]:
    query = db.query(Scenario)
    if company_id is not None:
        query = query.filter(Scenario.company_id == company_id)
    rows = query.order_by(Scenario.updated_at.desc(), Scenario.id.desc()).all()
    return [
        ReportScenarioOption(
            id=sc.id,
            company_id=sc.company_id,
            name=localize_scenario_name(sc.name, locale),
            horizon_months=sc.horizon_months,
            breakeven_risk_level=sc.breakeven_risk_level,
        )
        for sc in rows
    ]


@router.post("/import-csv", response_model=CsvImportResponse)
async def upload_financial_csv(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("analyst", "admin")),
) -> CsvImportResponse:
    raw_bytes = await file.read()
    filename = file.filename or "upload.csv"
    return import_financial_csv(
        db,
        raw_bytes=raw_bytes,
        filename=filename,
        actor_id=current_user.id,
    )


@router.get("", response_model=list[ReportItem])
def list_reports(
    company_id: int | None = Query(default=None),
    locale: SupportedLocale = Query(default="en"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[ReportItem]:
    query = db.query(Report)
    if company_id is not None:
        query = query.filter(Report.company_id == company_id)
    if current_user.role.code == "executive":
        query = query.filter(Report.status == "published")
    reports = query.order_by(Report.updated_at.desc(), Report.id.desc()).all()

    companies_by_id = {c.id: c for c in db.query(Company).all()}
    scenarios_by_id = {s.id: s for s in db.query(Scenario).all()}
    users_by_id = {u.id: u for u in db.query(User).all()}
    return [
        _serialize_report(r, companies_by_id, scenarios_by_id, users_by_id, locale=locale)
        for r in reports
    ]


@router.post("", response_model=ReportItem, status_code=status.HTTP_201_CREATED)
def create_report(
    payload: ReportCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("analyst", "admin")),
) -> ReportItem:
    company = db.query(Company).filter(Company.id == payload.company_id).first()
    if company is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Company {payload.company_id} not found.",
        )

    scenario: Scenario | None = None
    if payload.scenario_id is not None:
        scenario = db.query(Scenario).filter(Scenario.id == payload.scenario_id).first()
        if scenario is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Scenario {payload.scenario_id} not found.",
            )

    if payload.auto_generate:
        auto_title, auto_summary, auto_markdown = generate_auto_report(
            db,
            company=company,
            scenario=scenario,
            locale=payload.locale,
        )
        title = (payload.title or "").strip() or auto_title
        executive_summary = (payload.executive_summary or "").strip() or auto_summary
        content_markdown = (payload.content_markdown or "").strip() or auto_markdown
    else:
        title = (payload.title or "").strip()
        executive_summary = (payload.executive_summary or "").strip()
        content_markdown = (payload.content_markdown or "").strip()
        if not title or not executive_summary or not content_markdown:
            raise HTTPException(
                status_code=422,
                detail="title, executive_summary, and content_markdown are required when auto_generate is false.",
            )

    report = Report(
        company_id=company.id,
        scenario_id=scenario.id if scenario else None,
        author_id=current_user.id,
        title=title,
        executive_summary=executive_summary,
        content_markdown=content_markdown,
        status=payload.status,
    )
    db.add(report)
    db.flush()

    db.add(
        AuditLog(
            actor_id=current_user.id,
            action="REPORT_CREATE",
            entity_type="report",
            entity_id=str(report.id),
            details_json=json.dumps(
                {
                    "company_id": company.id,
                    "auto_generate": payload.auto_generate,
                    "status": report.status,
                }
            ),
        )
    )
    db.commit()
    db.refresh(report)
    return _hydrate_single_report(db, report, locale=payload.locale)


@router.get("/{report_id}", response_model=ReportItem)
def get_report(
    report_id: int,
    locale: SupportedLocale = Query(default="en"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ReportItem:
    report = db.query(Report).filter(Report.id == report_id).first()
    if report is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Report {report_id} not found.",
        )
    if current_user.role.code == "executive" and report.status != "published":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Draft and archived reports are restricted to analysts and administrators.",
        )
    return _hydrate_single_report(db, report, locale=locale)


@router.put("/{report_id}", response_model=ReportItem)
def update_report(
    report_id: int,
    payload: ReportUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("analyst", "admin")),
) -> ReportItem:
    report = db.query(Report).filter(Report.id == report_id).first()
    if report is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Report {report_id} not found.",
        )

    if "title" in payload.model_fields_set and payload.title is not None:
        report.title = payload.title.strip()
    if "executive_summary" in payload.model_fields_set and payload.executive_summary is not None:
        report.executive_summary = payload.executive_summary.strip()
    if "content_markdown" in payload.model_fields_set and payload.content_markdown is not None:
        report.content_markdown = payload.content_markdown
    if "status" in payload.model_fields_set and payload.status is not None:
        report.status = payload.status
    if "scenario_id" in payload.model_fields_set:
        if payload.scenario_id is not None:
            scenario = db.query(Scenario).filter(Scenario.id == payload.scenario_id).first()
            if scenario is None:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"Scenario {payload.scenario_id} not found.",
                )
        report.scenario_id = payload.scenario_id

    db.add(
        AuditLog(
            actor_id=current_user.id,
            action="REPORT_UPDATE",
            entity_type="report",
            entity_id=str(report.id),
            details_json=json.dumps({"status": report.status, "title": report.title}),
        )
    )
    db.commit()
    db.refresh(report)
    return _hydrate_single_report(db, report)


@router.delete("/{report_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_report(
    report_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("analyst", "admin")),
) -> Response:
    report = db.query(Report).filter(Report.id == report_id).first()
    if report is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Report {report_id} not found.",
        )
    if report.author_id != current_user.id and current_user.role.code != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the report author or an administrator can delete this report.",
        )

    title = report.title
    db.delete(report)
    db.add(
        AuditLog(
            actor_id=current_user.id,
            action="REPORT_DELETE",
            entity_type="report",
            entity_id=str(report_id),
            details_json=json.dumps({"title": title}),
        )
    )
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/{report_id}/export")
def export_report(
    report_id: int,
    export_format: Literal["md", "html"] = Query(default="md", alias="format"),
    locale: SupportedLocale = Query(default="en"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Response:
    report = db.query(Report).filter(Report.id == report_id).first()
    if report is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Report {report_id} not found.",
        )
    if current_user.role.code == "executive" and report.status != "published":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Draft and archived reports are restricted to analysts and administrators.",
        )

    company = db.query(Company).filter(Company.id == report.company_id).first()
    if company is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Company {report.company_id} not found.",
        )

    scenario = (
        db.query(Scenario).filter(Scenario.id == report.scenario_id).first()
        if report.scenario_id is not None
        else None
    )
    author = (
        db.query(User).filter(User.id == report.author_id).first()
        if report.author_id is not None
        else None
    )

    if export_format == "md":
        loc_title, loc_summary, loc_markdown = localize_report_fields(
            report.title,
            report.executive_summary,
            report.content_markdown,
            locale,
        )
        filename = build_safe_filename(loc_title, "md")
        summary_heading = "Резюме для руководства" if locale == "ru" else "Executive Summary"
        md_content = (
            f"---\n"
            f"title: {loc_title}\n"
            f"company: {company.name} ({company.ticker})\n"
            f"status: {report.status}\n"
            f"---\n\n"
            f"> **{summary_heading}:** {loc_summary}\n\n"
            f"{loc_markdown.strip()}\n"
        )
        return Response(
            content=md_content,
            media_type="text/markdown; charset=utf-8",
            headers={"Content-Disposition": f'attachment; filename="{filename}"'},
        )

    html_content = render_report_html(
        report,
        company=company,
        author_name=author.full_name if author else None,
        scenario=scenario,
        locale=locale,
    )
    return Response(
        content=html_content,
        media_type="text/html; charset=utf-8",
    )
