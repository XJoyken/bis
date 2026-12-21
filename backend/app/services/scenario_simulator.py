"""Interactive What-If Scenario Simulator service & persistence (WP-03)."""

from __future__ import annotations

import json
from datetime import date

from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.entities import AuditLog, Company, FinancialRecord, Scenario, User
from app.schemas.scenarios import (
    RiskLevel,
    ScenarioCreateRequest,
    ScenarioMonthlyPoint,
    ScenarioResponse,
    ScenarioSimulateRequest,
    ScenarioSimulationResult,
    ScenarioTotals,
)
from app.services.content_i18n import SupportedLocale, localize_scenario_fields


def _add_months(dt: date, months: int) -> date:
    total = (dt.year * 12 + (dt.month - 1)) + months
    year, month_zero = divmod(total, 12)
    return date(year, month_zero + 1, 1)


def _pct_delta(projected: float, baseline: float) -> float:
    if abs(baseline) < 1e-6:
        return 0.0
    return round(((projected - baseline) / abs(baseline)) * 100.0, 2)


def _compute_delta_totals(baseline: ScenarioTotals, projected: ScenarioTotals) -> ScenarioTotals:
    return ScenarioTotals(
        revenue=_pct_delta(projected.revenue, baseline.revenue),
        net_profit=_pct_delta(projected.net_profit, baseline.net_profit),
        cash_flow=_pct_delta(projected.cash_flow, baseline.cash_flow),
        market_share_pct=round(projected.market_share_pct - baseline.market_share_pct, 2),
    )


def _evaluate_risk_level(
    payload: ScenarioSimulateRequest,
    baseline_totals: ScenarioTotals,
    projected_totals: ScenarioTotals,
    min_monthly_profit: float,
    min_monthly_cash: float,
) -> RiskLevel:
    profit_delta_pct = _pct_delta(projected_totals.net_profit, baseline_totals.net_profit)
    proj_net_margin = (
        projected_totals.net_profit / projected_totals.revenue
        if projected_totals.revenue > 1e-6
        else -1.0
    )

    if (
        min_monthly_profit <= 0.0
        or min_monthly_cash <= 0.0
        or profit_delta_pct <= -30.0
        or proj_net_margin < 0.06
    ):
        return "critical"

    if (
        profit_delta_pct <= -12.0
        or proj_net_margin < 0.13
        or (payload.rate_shock_bps >= 150.0 and payload.competitor_aggression_pct >= 6.0)
    ):
        return "elevated"

    if (
        profit_delta_pct <= -4.0
        or proj_net_margin < 0.17
        or payload.competitor_aggression_pct >= 4.0
        or payload.rate_shock_bps >= 75.0
        or payload.price_change_pct >= 5.0
    ):
        return "moderate"

    return "low"


def simulate_scenario(db: Session, payload: ScenarioSimulateRequest) -> ScenarioSimulationResult:
    company = db.query(Company).filter(Company.id == payload.company_id).first()
    if company is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Company not found.")

    monthly_rows = (
        db.query(
            FinancialRecord.period_date,
            func.sum(FinancialRecord.revenue_actual).label("revenue"),
            func.sum(FinancialRecord.cogs).label("cogs"),
            func.sum(FinancialRecord.opex).label("opex"),
            func.sum(FinancialRecord.ebitda).label("ebitda"),
            func.sum(FinancialRecord.net_profit_actual).label("net_profit"),
            func.sum(FinancialRecord.operating_cash_flow).label("ocf"),
            func.avg(FinancialRecord.market_share_pct).label("share"),
        )
        .filter(FinancialRecord.company_id == payload.company_id)
        .group_by(FinancialRecord.period_date)
        .order_by(FinancialRecord.period_date.asc())
        .all()
    )
    if len(monthly_rows) < 12:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="At least 12 monthly financial records are required for scenario simulation.",
        )

    last_12 = monthly_rows[-12:]
    last_period: date = last_12[-1].period_date

    # Compute trailing YoY growth clamped to realistic executive range
    if len(monthly_rows) >= 24:
        prev_12 = monthly_rows[-24:-12]
        ltm_rev = sum(float(r.revenue) for r in last_12)
        prev_rev = sum(float(r.revenue) for r in prev_12)
        raw_growth = (ltm_rev - prev_rev) / max(prev_rev, 1e-6)
        annual_growth = min(0.16, max(0.02, raw_growth))
    else:
        annual_growth = 0.08

    # Normalized lever ratios
    p = payload.price_change_pct / 100.0
    mkt = payload.marketing_change_pct / 100.0
    eff = payload.cost_efficiency_pct / 100.0
    rate_delta_pct = payload.rate_shock_bps / 100.0
    inf = payload.inflation_shock_pct / 100.0
    comp = payload.competitor_aggression_pct / 100.0

    mkt_vol_lift = 0.22 * mkt - 0.12 * (max(0.0, mkt) ** 2)
    volume_mult = max(
        0.45,
        1.0 - 0.42 * p + mkt_vol_lift - 0.024 * rate_delta_pct - 0.45 * inf - 0.65 * comp,
    )

    monthly_points: list[ScenarioMonthlyPoint] = []
    base_rev_sum = 0.0
    base_np_sum = 0.0
    base_cf_sum = 0.0
    base_share_sum = 0.0

    proj_rev_sum = 0.0
    proj_np_sum = 0.0
    proj_cf_sum = 0.0
    proj_share_sum = 0.0

    min_monthly_profit = float("inf")
    min_monthly_cash = float("inf")

    for step in range(1, payload.horizon_months + 1):
        template = last_12[(step - 1) % 12]
        growth_factor = (1.0 + annual_growth) ** (step / 12.0)

        base_rev = float(template.revenue) * growth_factor
        base_cogs = float(template.cogs) * growth_factor
        base_opex = float(template.opex) * growth_factor
        base_ebitda = float(template.ebitda) * growth_factor
        base_np = float(template.net_profit) * growth_factor
        base_ocf = float(template.ocf) * growth_factor
        base_share = float(template.share)

        proj_rev = base_rev * (1.0 + p) * volume_mult
        proj_cogs = base_cogs * volume_mult * (1.0 + 0.65 * inf) * (1.0 - 0.45 * eff)
        proj_opex = base_opex * (1.0 + 0.22 * mkt + 0.45 * inf) * (1.0 - 0.85 * eff)
        proj_ebitda = proj_rev - proj_cogs - proj_opex

        # Compute exact delta bridge from baseline so zero-lever run matches baseline identically
        delta_ebitda = proj_ebitda - base_ebitda
        delta_fin_cost = base_rev * (0.0085 * rate_delta_pct)
        delta_ebt = delta_ebitda - delta_fin_cost
        tax_factor = 0.79 if (base_np + delta_ebt * 0.79) > 0.0 else 0.92
        proj_np = base_np + delta_ebt * tax_factor
        proj_ocf = base_ocf + delta_ebitda * 0.86 - delta_fin_cost * 0.75

        ramp = 0.5 + 0.5 * (step / payload.horizon_months)
        share_shift = (
            -0.14 * payload.price_change_pct
            + 0.09 * payload.marketing_change_pct
            - 0.24 * payload.competitor_aggression_pct
            - 0.08 * max(0.0, payload.inflation_shock_pct)
        ) * ramp
        proj_share = min(85.0, max(2.0, base_share + share_shift))

        period_str = _add_months(last_period, step).isoformat()
        monthly_points.append(
            ScenarioMonthlyPoint(
                period=period_str,
                baseline_revenue=round(base_rev, 2),
                projected_revenue=round(proj_rev, 2),
                baseline_net_profit=round(base_np, 2),
                projected_net_profit=round(proj_np, 2),
                baseline_cash_flow=round(base_ocf, 2),
                projected_cash_flow=round(proj_ocf, 2),
                baseline_market_share_pct=round(base_share, 2),
                projected_market_share_pct=round(proj_share, 2),
            )
        )

        base_rev_sum += base_rev
        base_np_sum += base_np
        base_cf_sum += base_ocf
        base_share_sum += base_share

        proj_rev_sum += proj_rev
        proj_np_sum += proj_np
        proj_cf_sum += proj_ocf
        proj_share_sum += proj_share

        min_monthly_profit = min(min_monthly_profit, proj_np)
        min_monthly_cash = min(min_monthly_cash, proj_ocf)

    n = float(payload.horizon_months)
    baseline_totals = ScenarioTotals(
        revenue=round(base_rev_sum, 2),
        net_profit=round(base_np_sum, 2),
        cash_flow=round(base_cf_sum, 2),
        market_share_pct=round(base_share_sum / n, 2),
    )
    projected_totals = ScenarioTotals(
        revenue=round(proj_rev_sum, 2),
        net_profit=round(proj_np_sum, 2),
        cash_flow=round(proj_cf_sum, 2),
        market_share_pct=round(proj_share_sum / n, 2),
    )
    delta_pct = _compute_delta_totals(baseline_totals, projected_totals)
    risk_level = _evaluate_risk_level(
        payload,
        baseline_totals,
        projected_totals,
        min_monthly_profit,
        min_monthly_cash,
    )

    return ScenarioSimulationResult(
        company_id=company.id,
        company_name=company.name,
        horizon_months=payload.horizon_months,
        baseline_totals=baseline_totals,
        projected_totals=projected_totals,
        delta_pct=delta_pct,
        monthly_comparison=monthly_points,
        breakeven_risk_level=risk_level,
    )


def _serialize_scenario(
    scenario: Scenario,
    company_name: str,
    created_by_name: str | None,
    locale: SupportedLocale = "en",
) -> ScenarioResponse:
    base_raw = json.loads(scenario.baseline_totals_json or "{}")
    proj_raw = json.loads(scenario.projected_totals_json or "{}")
    loc_name, loc_description = localize_scenario_fields(
        scenario.name,
        scenario.description,
        locale,
    )

    baseline = ScenarioTotals(
        revenue=float(base_raw.get("revenue", 0.0)),
        net_profit=float(base_raw.get("net_profit", 0.0)),
        cash_flow=float(base_raw.get("cash_flow", 0.0)),
        market_share_pct=float(base_raw.get("market_share_pct", 0.0)),
    )
    projected = ScenarioTotals(
        revenue=float(proj_raw.get("revenue", 0.0)),
        net_profit=float(proj_raw.get("net_profit", 0.0)),
        cash_flow=float(proj_raw.get("cash_flow", 0.0)),
        market_share_pct=float(proj_raw.get("market_share_pct", 0.0)),
    )

    return ScenarioResponse(
        id=scenario.id,
        company_id=scenario.company_id,
        company_name=company_name,
        created_by_id=scenario.created_by_id,
        created_by_name=created_by_name,
        name=loc_name,
        description=loc_description,
        horizon_months=scenario.horizon_months,
        price_change_pct=scenario.price_change_pct,
        marketing_change_pct=scenario.marketing_change_pct,
        cost_efficiency_pct=scenario.cost_efficiency_pct,
        rate_shock_bps=scenario.rate_shock_bps,
        inflation_shock_pct=scenario.inflation_shock_pct,
        competitor_aggression_pct=scenario.competitor_aggression_pct,
        baseline_totals=baseline,
        projected_totals=projected,
        delta_pct=_compute_delta_totals(baseline, projected),
        breakeven_risk_level=scenario.breakeven_risk_level,  # type: ignore[arg-type]
        created_at=scenario.created_at,
    )


def list_scenarios(
    db: Session,
    company_id: int | None = None,
    locale: SupportedLocale = "en",
) -> list[ScenarioResponse]:
    query = (
        db.query(Scenario, Company.name, User.full_name)
        .join(Company, Company.id == Scenario.company_id)
        .outerjoin(User, User.id == Scenario.created_by_id)
    )
    if company_id is not None:
        query = query.filter(Scenario.company_id == company_id)

    rows = query.order_by(Scenario.created_at.desc(), Scenario.id.desc()).all()
    return [_serialize_scenario(sc, cname, uname, locale=locale) for sc, cname, uname in rows]


def create_scenario(
    db: Session,
    payload: ScenarioCreateRequest,
    current_user: User,
) -> ScenarioResponse:
    sim = simulate_scenario(db, payload)
    sc = Scenario(
        company_id=payload.company_id,
        created_by_id=current_user.id,
        name=payload.name.strip(),
        description=payload.description.strip(),
        horizon_months=payload.horizon_months,
        price_change_pct=payload.price_change_pct,
        marketing_change_pct=payload.marketing_change_pct,
        cost_efficiency_pct=payload.cost_efficiency_pct,
        rate_shock_bps=payload.rate_shock_bps,
        inflation_shock_pct=payload.inflation_shock_pct,
        competitor_aggression_pct=payload.competitor_aggression_pct,
        baseline_totals_json=json.dumps(sim.baseline_totals.model_dump()),
        projected_totals_json=json.dumps(sim.projected_totals.model_dump()),
        breakeven_risk_level=sim.breakeven_risk_level,
    )
    db.add(sc)
    db.flush()

    db.add(
        AuditLog(
            actor_id=current_user.id,
            action="SCENARIO_CREATED",
            entity_type="scenario",
            entity_id=str(sc.id),
            details_json=json.dumps(
                {
                    "company_id": sc.company_id,
                    "name": sc.name,
                    "risk_level": sc.breakeven_risk_level,
                }
            ),
        )
    )
    db.commit()
    db.refresh(sc)

    return _serialize_scenario(sc, sim.company_name, current_user.full_name)


def delete_scenario(db: Session, scenario_id: int, current_user: User) -> None:
    sc = db.query(Scenario).filter(Scenario.id == scenario_id).first()
    if sc is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scenario not found.")

    role_code = current_user.role.code if current_user.role else ""
    if sc.created_by_id != current_user.id and role_code != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the scenario owner or an administrator can delete this scenario.",
        )

    sc_name = sc.name
    sc_company = sc.company_id
    db.delete(sc)
    db.add(
        AuditLog(
            actor_id=current_user.id,
            action="SCENARIO_DELETED",
            entity_type="scenario",
            entity_id=str(scenario_id),
            details_json=json.dumps({"company_id": sc_company, "name": sc_name}),
        )
    )
    db.commit()
