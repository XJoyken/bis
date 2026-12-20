"""Analytics service for Executive KPI Dashboard, Drill-Down, Competitors, and FRED Macro Overlay."""

from __future__ import annotations

from collections import defaultdict
from datetime import date

import numpy as np
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.entities import Company, FinancialRecord, MacroIndicator
from app.schemas.competitors import (
    CompetitorComparisonResponse,
    CompetitorMetric,
    CompetitorRanking,
    CompetitorTimelinePoint,
    CorrelationStrength,
    MacroCompanyMetric,
    MacroOverlayPoint,
    MacroOverlayResponse,
    MacroSeriesCode,
    MacroSeriesOption,
)
from app.schemas.dashboard import (
    CompanySummary,
    DashboardSummaryResponse,
    DrilldownFilters,
    DrilldownPoint,
    DrilldownResponse,
    Granularity,
    KpiMetricCard,
    PlanActualPoint,
    SegmentBreakdown,
    VarianceStatus,
)


def _resolve_company(db: Session, company_id: int | None) -> Company:
    if company_id is not None:
        company = db.query(Company).filter(Company.id == company_id).first()
        if company is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Company with id={company_id} not found",
            )
        return company

    company = db.query(Company).order_by(Company.is_primary.desc(), Company.id.asc()).first()
    if company is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No companies available in database",
        )
    return company


def _pct_delta(current: float, reference: float) -> float | None:
    if reference == 0:
        return None
    return round(((current - reference) / abs(reference)) * 100.0, 2)


def _variance_status(variance_pct: float) -> VarianceStatus:
    if variance_pct <= -5.0:
        return "critical"
    if variance_pct < -2.0:
        return "watch"
    return "on_track"


def _aggregate_records(records: list[FinancialRecord]) -> dict[str, float]:
    if not records:
        return {
            "revenue": 0.0,
            "revenue_plan": 0.0,
            "ebitda": 0.0,
            "ebitda_margin": 0.0,
            "net_profit": 0.0,
            "net_profit_plan": 0.0,
            "operating_cash_flow": 0.0,
            "sales_volume": 0.0,
            "market_share_pct": 0.0,
        }

    rev_actual = sum(r.revenue_actual for r in records)
    rev_plan = sum(r.revenue_plan for r in records)
    ebitda = sum(r.ebitda for r in records)
    np_actual = sum(r.net_profit_actual for r in records)
    np_plan = sum(r.net_profit_plan for r in records)
    ocf = sum(r.operating_cash_flow for r in records)
    volume = sum(r.sales_volume for r in records)

    ebitda_margin = (ebitda / rev_actual * 100.0) if rev_actual > 0 else 0.0
    if rev_actual > 0:
        weighted_share = sum(r.market_share_pct * r.revenue_actual for r in records) / rev_actual
    else:
        weighted_share = sum(r.market_share_pct for r in records) / len(records)

    return {
        "revenue": rev_actual,
        "revenue_plan": rev_plan,
        "ebitda": ebitda,
        "ebitda_margin": ebitda_margin,
        "net_profit": np_actual,
        "net_profit_plan": np_plan,
        "operating_cash_flow": ocf,
        "sales_volume": float(volume),
        "market_share_pct": weighted_share,
    }


def _classify_correlation(r_value: float) -> CorrelationStrength:
    if r_value >= 0.6:
        return "strong_positive"
    if r_value >= 0.25:
        return "moderate_positive"
    if r_value <= -0.6:
        return "strong_negative"
    if r_value <= -0.25:
        return "moderate_negative"
    return "weak"


def _compute_pearson(xs: list[float], ys: list[float]) -> float:
    if len(xs) < 2 or len(ys) < 2 or len(xs) != len(ys):
        return 0.0
    arr_x = np.asarray(xs, dtype=np.float64)
    arr_y = np.asarray(ys, dtype=np.float64)
    if np.std(arr_x) == 0.0 or np.std(arr_y) == 0.0:
        return 0.0
    corr = float(np.corrcoef(arr_x, arr_y)[0, 1])
    if np.isnan(corr) or np.isinf(corr):
        return 0.0
    return round(corr, 4)


def get_dashboard_summary(
    db: Session,
    company_id: int | None = None,
    year: int | None = None,
) -> DashboardSummaryResponse:
    company = _resolve_company(db, company_id)
    records = (
        db.query(FinancialRecord)
        .filter(FinancialRecord.company_id == company.id)
        .order_by(FinancialRecord.period_date.asc())
        .all()
    )

    available_years = sorted({r.period_date.year for r in records})
    target_year = year if year is not None else (available_years[-1] if available_years else 2026)

    by_ym: dict[tuple[int, int], list[FinancialRecord]] = defaultdict(list)
    for rec in records:
        by_ym[(rec.period_date.year, rec.period_date.month)].append(rec)

    cur_year_records = [r for r in records if r.period_date.year == target_year]
    cur_months = sorted({r.period_date.month for r in cur_year_records})
    prev_year_records = [
        r for r in records if r.period_date.year == (target_year - 1) and r.period_date.month in cur_months
    ]

    cur_agg = _aggregate_records(cur_year_records)
    prev_agg = _aggregate_records(prev_year_records)
    has_prev_year = len(prev_year_records) > 0

    ordered_ym = sorted(by_ym.keys())
    year_ym = [ym for ym in ordered_ym if ym[0] == target_year]
    latest_month_agg: dict[str, float] | None = None
    prior_month_agg: dict[str, float] | None = None
    if year_ym:
        latest_ym = year_ym[-1]
        latest_idx = ordered_ym.index(latest_ym)
        latest_month_agg = _aggregate_records(by_ym[latest_ym])
        if latest_idx > 0:
            prior_month_agg = _aggregate_records(by_ym[ordered_ym[latest_idx - 1]])

    kpi_specs: list[tuple[str, str, str | None]] = [
        ("revenue", "usd_m", "revenue_plan"),
        ("net_profit", "usd_m", "net_profit_plan"),
        ("ebitda_margin", "pct", None),
        ("operating_cash_flow", "usd_m", None),
        ("sales_volume", "units", None),
        ("market_share_pct", "pct", None),
    ]

    kpis: list[KpiMetricCard] = []
    for key, unit, plan_key in kpi_specs:
        val = cur_agg[key]
        prev_val = prev_agg[key] if has_prev_year else 0.0
        yoy_delta = _pct_delta(val, prev_val) if has_prev_year else None

        mom_delta: float | None = None
        if latest_month_agg is not None and prior_month_agg is not None:
            mom_delta = _pct_delta(latest_month_agg[key], prior_month_agg[key])

        plan_val: float | None = None
        plan_var: float | None = None
        if plan_key is not None:
            plan_val = round(cur_agg[plan_key], 2)
            plan_var = _pct_delta(val, cur_agg[plan_key])

        rounded_val = round(val) if unit == "units" else round(val, 2)
        rounded_prev = round(prev_val) if unit == "units" else round(prev_val, 2)

        kpis.append(
            KpiMetricCard(
                key=key,  # type: ignore[arg-type]
                value=float(rounded_val),
                previous_value=float(rounded_prev),
                yoy_delta_pct=yoy_delta,
                mom_delta_pct=mom_delta,
                plan_value=plan_val,
                plan_variance_pct=plan_var,
                unit=unit,  # type: ignore[arg-type]
            )
        )

    plan_vs_actual: list[PlanActualPoint] = []
    for month_num in cur_months:
        m_agg = _aggregate_records(by_ym[(target_year, month_num)])
        var_pct = _pct_delta(m_agg["revenue"], m_agg["revenue_plan"])
        var_val = var_pct if var_pct is not None else 0.0
        plan_vs_actual.append(
            PlanActualPoint(
                period=f"{target_year}-{month_num:02d}",
                revenue_actual=round(m_agg["revenue"], 2),
                revenue_plan=round(m_agg["revenue_plan"], 2),
                net_profit_actual=round(m_agg["net_profit"], 2),
                net_profit_plan=round(m_agg["net_profit_plan"], 2),
                ebitda_margin_pct=round(m_agg["ebitda_margin"], 2),
                operating_cash_flow=round(m_agg["operating_cash_flow"], 2),
                variance_pct=var_val,
                status=_variance_status(var_val),
            )
        )

    return DashboardSummaryResponse(
        company=CompanySummary.model_validate(company),
        year=target_year,
        available_years=available_years,
        kpis=kpis,
        plan_vs_actual=plan_vs_actual,
    )


def get_dashboard_drilldown(
    db: Session,
    company_id: int | None = None,
    granularity: Granularity = "year",
    year: int | None = None,
    quarter: int | None = None,
    region: str | None = None,
    product_line: str | None = None,
) -> DrilldownResponse:
    company = _resolve_company(db, company_id)
    all_records = (
        db.query(FinancialRecord)
        .filter(FinancialRecord.company_id == company.id)
        .order_by(FinancialRecord.period_date.asc())
        .all()
    )

    available_years = sorted({r.period_date.year for r in all_records})
    available_regions = sorted({r.region for r in all_records})
    available_product_lines = sorted({r.product_line for r in all_records})

    filtered = all_records
    if year is not None:
        filtered = [r for r in filtered if r.period_date.year == year]
    if quarter is not None:
        filtered = [r for r in filtered if ((r.period_date.month - 1) // 3 + 1) == quarter]
    if region:
        filtered = [r for r in filtered if r.region == region]
    if product_line:
        filtered = [r for r in filtered if r.product_line == product_line]

    buckets: dict[tuple[int, int | None, int | None], list[FinancialRecord]] = defaultdict(list)
    for rec in filtered:
        y = rec.period_date.year
        q = (rec.period_date.month - 1) // 3 + 1
        m = rec.period_date.month
        if granularity == "year":
            key = (y, None, None)
        elif granularity == "quarter":
            key = (y, q, None)
        else:
            key = (y, q, m)
        buckets[key].append(rec)

    series: list[DrilldownPoint] = []
    for bucket_key in sorted(buckets.keys()):
        b_year, b_quarter, b_month = bucket_key
        agg = _aggregate_records(buckets[bucket_key])
        var_pct = _pct_delta(agg["revenue"], agg["revenue_plan"])
        var_val = var_pct if var_pct is not None else 0.0
        if granularity == "year":
            period_label = f"{b_year}"
        elif granularity == "quarter":
            period_label = f"{b_year}-Q{b_quarter}"
        else:
            period_label = f"{b_year}-{b_month:02d}"

        series.append(
            DrilldownPoint(
                period=period_label,
                year=b_year,
                quarter=b_quarter,
                month=b_month,
                revenue_actual=round(agg["revenue"], 2),
                revenue_plan=round(agg["revenue_plan"], 2),
                net_profit_actual=round(agg["net_profit"], 2),
                net_profit_plan=round(agg["net_profit_plan"], 2),
                ebitda=round(agg["ebitda"], 2),
                ebitda_margin_pct=round(agg["ebitda_margin"], 2),
                operating_cash_flow=round(agg["operating_cash_flow"], 2),
                sales_volume=int(round(agg["sales_volume"])),
                market_share_pct=round(agg["market_share_pct"], 2),
                variance_pct=var_val,
                status=_variance_status(var_val),
            )
        )

    total_rev = sum(r.revenue_actual for r in filtered)

    def _build_segment_breakdown(attr: str) -> list[SegmentBreakdown]:
        grouped: dict[str, list[FinancialRecord]] = defaultdict(list)
        for rec in filtered:
            grouped[str(getattr(rec, attr))].append(rec)

        items: list[SegmentBreakdown] = []
        for seg_name, seg_recs in grouped.items():
            agg = _aggregate_records(seg_recs)
            var_pct = _pct_delta(agg["revenue"], agg["revenue_plan"])
            var_val = var_pct if var_pct is not None else 0.0
            share = round((agg["revenue"] / total_rev * 100.0), 2) if total_rev > 0 else 0.0
            items.append(
                SegmentBreakdown(
                    name=seg_name,
                    revenue_actual=round(agg["revenue"], 2),
                    revenue_plan=round(agg["revenue_plan"], 2),
                    net_profit_actual=round(agg["net_profit"], 2),
                    ebitda_margin_pct=round(agg["ebitda_margin"], 2),
                    operating_cash_flow=round(agg["operating_cash_flow"], 2),
                    sales_volume=int(round(agg["sales_volume"])),
                    share_of_revenue_pct=share,
                    variance_pct=var_val,
                    status=_variance_status(var_val),
                )
            )
        items.sort(key=lambda item: item.revenue_actual, reverse=True)
        return items

    return DrilldownResponse(
        company=CompanySummary.model_validate(company),
        filters_applied=DrilldownFilters(
            company_id=company.id,
            granularity=granularity,
            year=year,
            quarter=quarter,
            region=region,
            product_line=product_line,
        ),
        available_years=available_years,
        available_regions=available_regions,
        available_product_lines=available_product_lines,
        series=series,
        breakdown_by_region=_build_segment_breakdown("region"),
        breakdown_by_product=_build_segment_breakdown("product_line"),
    )


def get_competitor_comparison(
    db: Session,
    start_year: int = 2021,
    end_year: int = 2026,
    metric: CompetitorMetric = "revenue",
) -> CompetitorComparisonResponse:
    if start_year > end_year:
        raise HTTPException(
            status_code=422,
            detail="start_year must be less than or equal to end_year",
        )

    companies = db.query(Company).order_by(Company.is_primary.desc(), Company.id.asc()).all()
    company_by_id = {c.id: c for c in companies}

    all_dates = db.query(FinancialRecord.period_date).distinct().all()
    available_years = sorted({row[0].year for row in all_dates})

    # Include end_year - 1 when computing YoY delta for rankings even if start_year == end_year
    query_start = date(min(start_year, end_year - 1), 1, 1)
    query_end = date(end_year, 12, 31)
    records = (
        db.query(FinancialRecord)
        .filter(
            FinancialRecord.period_date >= query_start,
            FinancialRecord.period_date <= query_end,
        )
        .order_by(FinancialRecord.period_date.asc())
        .all()
    )

    by_period_company: dict[date, dict[int, list[FinancialRecord]]] = defaultdict(lambda: defaultdict(list))
    by_company_year: dict[int, dict[int, list[FinancialRecord]]] = defaultdict(lambda: defaultdict(list))
    by_company_span: dict[int, list[FinancialRecord]] = defaultdict(list)

    for rec in records:
        if rec.company_id not in company_by_id:
            continue
        rec_year = rec.period_date.year
        by_company_year[rec.company_id][rec_year].append(rec)
        if start_year <= rec_year <= end_year:
            by_period_company[rec.period_date][rec.company_id].append(rec)
            by_company_span[rec.company_id].append(rec)

    def _extract_metric(agg: dict[str, float]) -> float:
        return round(agg[metric], 2)

    timeline: list[CompetitorTimelinePoint] = []
    for pdate in sorted(by_period_company.keys()):
        values: dict[str, float] = {}
        for comp in companies:
            comp_recs = by_period_company[pdate].get(comp.id, [])
            values[comp.slug] = _extract_metric(_aggregate_records(comp_recs))
        timeline.append(CompetitorTimelinePoint(period=f"{pdate.year}-{pdate.month:02d}", values=values))

    rankings_raw: list[tuple[float, Company, float, float | None, float]] = []
    for comp in companies:
        latest_year_recs = by_company_year[comp.id].get(end_year, [])
        prev_year_recs = by_company_year[comp.id].get(end_year - 1, [])
        span_recs = by_company_span.get(comp.id, [])

        latest_agg = _aggregate_records(latest_year_recs)
        prev_agg = _aggregate_records(prev_year_recs)
        span_agg = _aggregate_records(span_recs)

        latest_val = _extract_metric(latest_agg)
        yoy_delta = _pct_delta(latest_agg[metric], prev_agg[metric]) if prev_year_recs else None
        span_val = _extract_metric(span_agg)

        latest_month_val = 0.0
        if timeline:
            latest_month_val = timeline[-1].values.get(comp.slug, 0.0)

        rankings_raw.append((latest_val, comp, latest_month_val, yoy_delta, span_val))

    rankings_raw.sort(key=lambda item: item[0], reverse=True)
    latest_rankings = [
        CompetitorRanking(
            rank=idx,
            company=CompanySummary.model_validate(comp),
            latest_value=latest_val,
            latest_month_value=latest_month_val,
            yoy_delta_pct=yoy_delta,
            period_span_value=span_val,
        )
        for idx, (latest_val, comp, latest_month_val, yoy_delta, span_val) in enumerate(rankings_raw, start=1)
    ]

    unit = "usd_m" if metric == "revenue" else "pct"
    return CompetitorComparisonResponse(
        metric=metric,
        unit=unit,
        start_year=start_year,
        end_year=end_year,
        available_years=available_years,
        companies=[CompanySummary.model_validate(c) for c in companies],
        timeline=timeline,
        latest_rankings=latest_rankings,
    )


def get_macro_overlay(
    db: Session,
    company_id: int | None = None,
    series_code: MacroSeriesCode = "CPI_YOY",
    company_metric: MacroCompanyMetric = "revenue",
) -> MacroOverlayResponse:
    company = _resolve_company(db, company_id)

    all_macro_rows = db.query(MacroIndicator).order_by(MacroIndicator.period_date.asc()).all()
    series_meta: dict[str, MacroSeriesOption] = {}
    selected_macro_by_date: dict[date, MacroIndicator] = {}
    for row in all_macro_rows:
        if row.series_code not in series_meta:
            series_meta[row.series_code] = MacroSeriesOption(
                series_code=row.series_code,
                indicator_name=row.indicator_name,
                unit=row.unit,
                source=row.source,
            )
        if row.series_code == series_code:
            selected_macro_by_date[row.period_date] = row

    if series_code not in series_meta:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Macro series '{series_code}' not found",
        )

    fin_records = (
        db.query(FinancialRecord)
        .filter(FinancialRecord.company_id == company.id)
        .order_by(FinancialRecord.period_date.asc())
        .all()
    )
    by_date: dict[date, list[FinancialRecord]] = defaultdict(list)
    for rec in fin_records:
        by_date[rec.period_date].append(rec)

    common_dates = sorted(set(by_date.keys()) & set(selected_macro_by_date.keys()))
    points: list[MacroOverlayPoint] = []
    comp_vals: list[float] = []
    macro_vals: list[float] = []

    for pdate in common_dates:
        agg = _aggregate_records(by_date[pdate])
        c_val = round(agg[company_metric], 2)
        m_val = round(selected_macro_by_date[pdate].value, 2)
        comp_vals.append(c_val)
        macro_vals.append(m_val)
        points.append(
            MacroOverlayPoint(
                period=f"{pdate.year}-{pdate.month:02d}",
                company_value=c_val,
                macro_value=m_val,
            )
        )

    pearson_r = _compute_pearson(comp_vals, macro_vals)
    meta = series_meta[series_code]
    company_unit = "pct" if company_metric == "market_share_pct" else "usd_m"

    return MacroOverlayResponse(
        company=CompanySummary.model_validate(company),
        company_metric=company_metric,
        company_unit=company_unit,
        series_code=series_code,
        indicator_name=meta.indicator_name,
        unit=meta.unit,
        source=meta.source,
        pearson_correlation=pearson_r,
        correlation_strength=_classify_correlation(pearson_r),
        available_series=sorted(series_meta.values(), key=lambda s: s.series_code),
        points=points,
    )
