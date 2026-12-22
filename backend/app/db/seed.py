"""Idempotent deterministic database seed & one-command reset for offline exam readiness."""

from __future__ import annotations

import argparse
import csv
import json
import math
import random
from datetime import date
from pathlib import Path

from sqlalchemy import inspect, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import hash_password
from app.db.base import Base
from app.db.migrations import drop_all_tables_and_alembic, upgrade_db_to_head
from app.db.session import SessionLocal, engine, ensure_database_exists, wait_for_db
from app.models.entities import (
    AlertThreshold,
    Anomaly,
    AuditLog,
    Company,
    FinancialRecord,
    MacroIndicator,
    Report,
    Role,
    Scenario,
    User,
)

DATA_DIR = Path(__file__).resolve().parents[2] / "data"
FRED_CSV = DATA_DIR / "fred_macro_2021_2026.csv"

DEMO_PASSWORD = "StratOS2026!"

REGIONS = ("North America", "Europe", "APAC")
PRODUCTS = ("Enterprise Cloud", "Analytics Suite", "Edge Devices")

REGION_WEIGHTS = {"North America": 0.46, "Europe": 0.31, "APAC": 0.23}
PRODUCT_WEIGHTS = {"Enterprise Cloud": 0.44, "Analytics Suite": 0.34, "Edge Devices": 0.22}
PRODUCT_MARGINS = {"Enterprise Cloud": 0.68, "Analytics Suite": 0.74, "Edge Devices": 0.44}


def _load_macro_rows() -> list[dict[str, str]]:
    with FRED_CSV.open("r", encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def reset_and_seed_db(
    db: Session,
    *,
    drop_tables: bool = True,
    recreate_schema: bool = False,
) -> dict[str, int]:
    """Deterministically reset and populate the full StratOS 2021-2026 dataset."""
    bind = db.get_bind()
    if recreate_schema:
        db.rollback()
        db.close()
        if isinstance(bind, Engine):
            bind.dispose()
        drop_all_tables_and_alembic(bind)
        upgrade_db_to_head(bind)
    else:
        db.rollback()
        existing_tables = set(inspect(bind).get_table_names())
        expected_tables = set(Base.metadata.tables.keys())
        if not expected_tables.issubset(existing_tables) or "alembic_version" not in existing_tables:
            upgrade_db_to_head(bind)
        if drop_tables:
            db.execute(
                text(
                    "TRUNCATE TABLE "
                    "audit_logs, reports, scenarios, forecast_runs, anomalies, "
                    "alert_thresholds, financial_records, macro_indicators, "
                    "users, companies, roles "
                    "RESTART IDENTITY CASCADE"
                )
            )
            db.commit()

    rng = random.Random(42)

    # 1. Roles (3 distinct RBAC actors matching USE_CASE_DIAGRAM.md & RBAC_MATRIX.md)
    roles_spec = [
        ("executive", "Executive", "C-level strategic decision-maker with read/simulation/advisor access"),
        (
            "analyst",
            "Financial Analyst",
            "Business analyst with anomaly triage, CSV import, and report authoring",
        ),
        ("admin", "System Administrator", "Full platform administration, user/company CRUD, and DB reset"),
    ]
    roles: dict[str, Role] = {}
    for code, name, desc in roles_spec:
        role = Role(code=code, name=name, description=desc)
        db.add(role)
        roles[code] = role
    db.flush()

    # 2. Demo Users (1-click quick login accounts)
    pw_hash = hash_password(DEMO_PASSWORD)
    users_spec = [
        ("ceo@stratos.local", "Elena Vance", "Executive Board", "executive", "en"),
        ("analyst@stratos.local", "Timur Kassymov", "FP&A Analytics", "analyst", "en"),
        ("admin@stratos.local", "Daniel Kim", "Platform Operations", "admin", "en"),
    ]
    users: dict[str, User] = {}
    for email, full_name, dept, role_code, locale in users_spec:
        user = User(
            role_id=roles[role_code].id,
            email=email,
            password_hash=pw_hash,
            full_name=full_name,
            department=dept,
            preferred_locale=locale,
            is_active=True,
        )
        db.add(user)
        users[role_code] = user
    db.flush()

    # 3. Companies (1 primary + 3 competing companies)
    companies_spec = [
        (
            "apex-dynamics",
            "Apex Dynamics Corp",
            "APXD",
            "Enterprise Technology",
            "Austin, USA",
            True,
            "#2563eb",
        ),
        (
            "vanguard-tech",
            "Vanguard Tech Holdings",
            "VNGT",
            "Enterprise Technology",
            "San Jose, USA",
            False,
            "#7c3aed",
        ),
        (
            "horizon-systems",
            "Horizon Systems AG",
            "HRZN",
            "Enterprise Technology",
            "Munich, Germany",
            False,
            "#0891b2",
        ),
        (
            "nordic-pulse",
            "Nordic Pulse Group",
            "NRDP",
            "Enterprise Technology",
            "Stockholm, Sweden",
            False,
            "#ea580c",
        ),
    ]
    companies: dict[str, Company] = {}
    for slug, name, ticker, sector, hq, is_primary, color in companies_spec:
        comp = Company(
            slug=slug,
            name=name,
            ticker=ticker,
            sector=sector,
            headquarters=hq,
            is_primary=is_primary,
            brand_color=color,
        )
        db.add(comp)
        companies[slug] = comp
    db.flush()

    # 4. Macro Indicators (real bundled FRED 2021-2026 CSV)
    macro_rows = _load_macro_rows()
    macro_by_period: dict[date, dict[str, float]] = {}
    macro_objs: list[MacroIndicator] = []
    for row in macro_rows:
        pdate = date.fromisoformat(row["period_date"])
        val = float(row["value"])
        macro_by_period.setdefault(pdate, {})[row["series_code"]] = val
        macro_objs.append(
            MacroIndicator(
                period_date=pdate,
                series_code=row["series_code"],
                indicator_name=row["indicator_name"],
                value=val,
                unit=row["unit"],
                source=row["source"],
            )
        )
    db.add_all(macro_objs)
    db.flush()

    # 5. Financial Records (72 months x 4 companies x 3 regions x 3 product lines = 2,592 rows)
    # Revenue values in USD millions ($M) for clean executive readability
    company_params = {
        "apex-dynamics": {"base_rev": 42.0, "cagr": 0.145, "opex_ratio": 0.30, "base_share": 31.5},
        "vanguard-tech": {"base_rev": 47.0, "cagr": 0.112, "opex_ratio": 0.31, "base_share": 33.8},
        "horizon-systems": {"base_rev": 29.0, "cagr": 0.095, "opex_ratio": 0.32, "base_share": 20.4},
        "nordic-pulse": {"base_rev": 20.5, "cagr": 0.130, "opex_ratio": 0.29, "base_share": 14.3},
    }

    # Deliberate realistic anomalies injected on Apex Dynamics for live exam demos
    shock_map: dict[tuple[str, date, str, str], tuple[float, float, float]] = {
        # (company_slug, period_date, region, product) -> (rev_mult, cogs_mult, cash_mult)
        ("apex-dynamics", date(2025, 5, 1), "Europe", "Edge Devices"): (0.76, 1.24, 0.58),
        ("apex-dynamics", date(2025, 11, 1), "North America", "Enterprise Cloud"): (0.83, 1.12, 0.72),
        ("apex-dynamics", date(2026, 2, 1), "APAC", "Analytics Suite"): (0.79, 1.16, 0.65),
        ("apex-dynamics", date(2026, 8, 1), "Europe", "Edge Devices"): (0.74, 1.28, 0.52),
        ("vanguard-tech", date(2026, 4, 1), "North America", "Edge Devices"): (0.82, 1.18, 0.68),
        ("horizon-systems", date(2026, 6, 1), "APAC", "Enterprise Cloud"): (0.80, 1.15, 0.70),
    }

    fin_objs: list[FinancialRecord] = []
    indexed_records: dict[tuple[str, date, str, str], FinancialRecord] = {}
    periods = sorted(macro_by_period.keys())

    for t_idx, pdate in enumerate(periods):
        m = macro_by_period[pdate]
        cpi = m.get("CPI_YOY", 2.5)
        fed = m.get("FED_FUNDS", 3.5)
        gdp = m.get("GDP_GROWTH", 2.5)
        month_num = pdate.month

        # Seasonal factor (Q4 enterprise budget flush, Q1 slight dip)
        seasonality = (
            1.0 + 0.08 * math.sin((month_num - 3) * math.pi / 6.0) + (0.09 if month_num == 12 else 0.0)
        )
        macro_demand_factor = (
            1.0 + 0.012 * (gdp - 2.5) - 0.009 * max(0.0, fed - 3.5) - 0.006 * max(0.0, cpi - 3.0)
        )

        for slug, params in company_params.items():
            comp = companies[slug]
            growth = (1.0 + params["cagr"]) ** (t_idx / 12.0)
            total_comp_base = params["base_rev"] * growth * seasonality * macro_demand_factor

            # Market share gently evolves over 2021-2026
            share_drift = (
                (0.045 * t_idx)
                if slug == "apex-dynamics"
                else (
                    -0.025 * t_idx
                    if slug == "vanguard-tech"
                    else (-0.022 * t_idx if slug == "horizon-systems" else 0.002 * t_idx)
                )
            )
            comp_share = max(8.0, min(45.0, params["base_share"] + share_drift))

            for region in REGIONS:
                for prod in PRODUCTS:
                    seg_weight = REGION_WEIGHTS[region] * PRODUCT_WEIGHTS[prod]
                    noise = rng.uniform(0.965, 1.035)
                    plan_noise = rng.uniform(0.99, 1.03)

                    rev_plan = round(total_comp_base * seg_weight * plan_noise, 3)
                    rev_actual = round(total_comp_base * seg_weight * noise, 3)

                    gross_margin = PRODUCT_MARGINS[prod] - 0.004 * max(0.0, cpi - 3.0)
                    cogs = round(rev_actual * (1.0 - gross_margin), 3)
                    opex = round(rev_actual * params["opex_ratio"] * rng.uniform(0.96, 1.04), 3)

                    shock = shock_map.get((slug, pdate, region, prod))
                    cash_mult = 1.0
                    seg_share = round(comp_share * rng.uniform(0.94, 1.06), 2)
                    if shock:
                        rev_m, cogs_m, cash_mult = shock
                        rev_actual = round(rev_actual * rev_m, 3)
                        cogs = round(cogs * cogs_m, 3)
                        seg_share = round(max(5.0, seg_share - 2.8), 2)

                    ebitda = round(rev_actual - cogs - opex, 3)
                    # Interest & tax load sensitive to Fed Funds Rate
                    fin_cost = round(rev_actual * (0.012 + 0.0025 * fed), 3)
                    ebt = ebitda - fin_cost
                    net_profit_actual = round(ebt * 0.79 if ebt > 0 else ebt * 0.92, 3)
                    net_profit_plan = round(rev_plan * (gross_margin - params["opex_ratio"] - 0.02) * 0.79, 3)
                    ocf = round((ebitda * 0.86 - fin_cost * 0.7) * cash_mult * rng.uniform(0.94, 1.06), 3)
                    unit_price = (
                        0.018
                        if prod == "Enterprise Cloud"
                        else (0.014 if prod == "Analytics Suite" else 0.009)
                    )
                    sales_volume = max(25, int(round(rev_actual / unit_price)))

                    rec = FinancialRecord(
                        company_id=comp.id,
                        imported_by_id=None,
                        period_date=pdate,
                        region=region,
                        product_line=prod,
                        revenue_actual=rev_actual,
                        revenue_plan=rev_plan,
                        cogs=cogs,
                        opex=opex,
                        ebitda=ebitda,
                        net_profit_actual=net_profit_actual,
                        net_profit_plan=net_profit_plan,
                        operating_cash_flow=ocf,
                        sales_volume=sales_volume,
                        market_share_pct=seg_share,
                    )
                    fin_objs.append(rec)
                    if shock:
                        indexed_records[(slug, pdate, region, prod)] = rec

    db.add_all(fin_objs)
    db.flush()

    # 6. Default Alert Thresholds (editable in Admin Panel)
    thresholds_spec = [
        ("revenue_plan_miss_pct", -8.0, -15.0),
        ("ebitda_margin_min_pct", 18.0, 12.0),
        ("cash_flow_zscore", -1.8, -2.5),
        ("market_share_drop_pct", -1.5, -2.5),
    ]
    for metric_key, warn_v, crit_v in thresholds_spec:
        db.add(
            AlertThreshold(
                company_id=companies["apex-dynamics"].id,
                updated_by_id=users["admin"].id,
                metric_key=metric_key,
                warn_value=warn_v,
                critical_value=crit_v,
            )
        )

    # 7. Seeded Business Anomalies & Risks (aligned with injected shocks)
    anomalies_spec = [
        (
            "apex-dynamics",
            date(2026, 8, 1),
            "Europe",
            "Edge Devices",
            "ebitda_margin",
            "isolation_forest",
            "critical",
            "open",
            "Europe Edge Devices Margin Compression & Cash Stress",
            "COGS surged +28% above baseline while revenue missed plan by 26%, compressing EBITDA margin and cutting operating cash flow nearly in half.",
            users["analyst"].id,
        ),
        (
            "apex-dynamics",
            date(2026, 2, 1),
            "APAC",
            "Analytics Suite",
            "revenue_plan_variance",
            "threshold_rule",
            "high",
            "investigating",
            "APAC Analytics Suite Q1 Plan Shortfall (-21%)",
            "Enterprise renewal delays in APAC reduced Analytics Suite revenue 21% below plan with concurrent market-share pullback.",
            users["analyst"].id,
        ),
        (
            "apex-dynamics",
            date(2025, 11, 1),
            "North America",
            "Enterprise Cloud",
            "operating_cash_flow",
            "rolling_zscore",
            "high",
            "open",
            "North America Cloud Q4 Cash Conversion Dip",
            "Receivables stretch and cloud infrastructure cost spike drove a -2.4 sigma drop in operating cash flow.",
            None,
        ),
        (
            "apex-dynamics",
            date(2025, 5, 1),
            "Europe",
            "Edge Devices",
            "gross_margin",
            "isolation_forest",
            "medium",
            "mitigated",
            "Component Supply Bottleneck in Europe Hardware",
            "Temporary component tariff pressure increased hardware COGS; mitigated via Q3 dual-sourcing renegotiation.",
            users["analyst"].id,
        ),
        (
            "vanguard-tech",
            date(2026, 4, 1),
            "North America",
            "Edge Devices",
            "market_share_pct",
            "rolling_zscore",
            "medium",
            "open",
            "Competitor Vanguard Tech Hardware Share Drop",
            "Vanguard Tech experienced an 18% revenue dip in North America Edge Devices — potential capture window for Apex Dynamics.",
            None,
        ),
        (
            "horizon-systems",
            date(2026, 6, 1),
            "APAC",
            "Enterprise Cloud",
            "revenue_plan_variance",
            "threshold_rule",
            "low",
            "dismissed",
            "Horizon Systems APAC Cloud Slowdown",
            "Competitor seasonal pipeline pushout observed across APAC cloud contracts; monitored for pricing impact.",
            None,
        ),
    ]
    for (
        slug,
        pdate,
        region,
        prod,
        metric,
        method,
        sev,
        status_val,
        title,
        summary,
        assignee_id,
    ) in anomalies_spec:
        rec = indexed_records.get((slug, pdate, region, prod))
        actual_v = rec.revenue_actual if rec else 4.2
        expected_v = rec.revenue_plan if rec else 5.6
        db.add(
            Anomaly(
                company_id=companies[slug].id,
                financial_record_id=rec.id if rec else None,
                assigned_to_id=assignee_id,
                period_date=pdate,
                region=region,
                product_line=prod,
                metric_name=metric,
                actual_value=round(actual_v, 2),
                expected_value=round(expected_v, 2),
                anomaly_score=round(-0.84 if sev == "critical" else (-0.68 if sev == "high" else -0.45), 3),
                detection_method=method,
                severity=sev,
                status=status_val,
                title=title,
                summary=summary,
                resolution_notes="Supplier contracts renegotiated in Q3 2025."
                if status_val == "mitigated"
                else "",
            )
        )

    # 8. Saved What-If Scenarios (searchable via DEMO-03)
    apex_id = companies["apex-dynamics"].id
    scenarios_spec = [
        (
            "FY2027 Base Growth Plan",
            "Balanced 2.5% pricing optimization with disciplined OPEX efficiency under stable Fed Funds rate.",
            12,
            2.5,
            4.0,
            3.0,
            0.0,
            0.0,
            1.0,
            {"revenue": 920.0, "net_profit": 212.0, "cash_flow": 258.0, "market_share_pct": 34.4},
            {"revenue": 958.4, "net_profit": 236.8, "cash_flow": 281.5, "market_share_pct": 35.1},
            "low",
        ),
        (
            "Aggressive Pricing & OPEX Efficiency",
            "Margin expansion strategy targeting +5% enterprise pricing and 7% cloud/SG&A automation savings.",
            12,
            5.0,
            2.0,
            7.0,
            25.0,
            0.5,
            2.5,
            {"revenue": 920.0, "net_profit": 212.0, "cash_flow": 258.0, "market_share_pct": 34.4},
            {"revenue": 941.2, "net_profit": 261.4, "cash_flow": 304.9, "market_share_pct": 33.9},
            "moderate",
        ),
        (
            "High-Rate Recession Stress Test",
            "Downside macro stress: +175 bps rate shock, +2.0% inflation spike, and aggressive competitor discounting.",
            12,
            -2.0,
            -5.0,
            2.0,
            175.0,
            2.0,
            8.0,
            {"revenue": 920.0, "net_profit": 212.0, "cash_flow": 258.0, "market_share_pct": 34.4},
            {"revenue": 811.6, "net_profit": 146.2, "cash_flow": 184.0, "market_share_pct": 31.8},
            "elevated",
        ),
    ]
    saved_scenarios: list[Scenario] = []
    for name, desc, horizon, price, mkt, eff, rate_s, inf_s, comp_s, base_t, proj_t, risk in scenarios_spec:
        sc = Scenario(
            company_id=apex_id,
            created_by_id=users["executive"].id,
            name=name,
            description=desc,
            horizon_months=horizon,
            price_change_pct=price,
            marketing_change_pct=mkt,
            cost_efficiency_pct=eff,
            rate_shock_bps=rate_s,
            inflation_shock_pct=inf_s,
            competitor_aggression_pct=comp_s,
            baseline_totals_json=json.dumps(base_t),
            projected_totals_json=json.dumps(proj_t),
            breakeven_risk_level=risk,
        )
        db.add(sc)
        saved_scenarios.append(sc)
    db.flush()

    # 9. Initial Strategic Reports (searchable via DEMO-03)
    reports_spec = [
        (
            "Q4 2026 Executive Board Review — Apex Dynamics",
            "Consolidated revenue growth outperformed Vanguard Tech by +3.3pp CAGR, while Europe Edge Devices margin compression requires targeted Q1 cost remediation.",
            (
                "# Q4 2026 Executive Board Review\n\n"
                "## Key Highlights\n"
                "- **Primary Company:** Apex Dynamics Corp (`APXD`)\n"
                "- **Growth Engine:** Enterprise Cloud & Analytics Suite drove 78% of consolidated gross margin.\n"
                "- **Risk Watch:** Europe Edge Devices flagged a critical EBITDA margin compression event in Aug 2026.\n\n"
                "## Recommended Actions\n"
                "1. Execute Europe Edge Devices supplier renegotiation to recover 350 bps of gross margin.\n"
                "2. Reallocate +4% marketing budget toward APAC Analytics Suite renewals.\n"
            ),
            saved_scenarios[0].id,
            users["analyst"].id,
            "published",
        ),
        (
            "FRED Macroeconomic Sensitivity & Rate-Cut Outlook",
            "Analysis of US CPI normalization toward 2.2% and Fed Funds easing toward 3.1%, unlocking lower financing drag and stronger enterprise IT CapEx.",
            (
                "# Macroeconomic Sensitivity Brief (2021–2026)\n\n"
                "## FRED Series Alignment\n"
                "- **CPI YoY:** Peaked at 9.1% (Jun 2022) and normalized toward 2.1%–2.5% in 2026.\n"
                "- **Fed Funds Rate:** Declining from 5.33% peak toward 3.08%, reducing debt-service drag.\n"
                "- **Industrial Production:** Steady expansion to 107.4 supports Enterprise Cloud demand.\n"
            ),
            saved_scenarios[2].id,
            users["analyst"].id,
            "published",
        ),
        (
            "Competitor Landscape: Vanguard Tech vs Horizon Systems",
            "Benchmark of market share shifts across North America, Europe, and APAC highlighting Apex Dynamics' 3.2pp share gain since 2021.",
            (
                "# Competitive Positioning Report\n\n"
                "## Share Trajectory\n"
                "- **Apex Dynamics Corp:** Expanded market share steadily via Analytics Suite adoption.\n"
                "- **Vanguard Tech:** Hardware margin pressure in North America created an enterprise capture window.\n"
                "- **Nordic Pulse:** Fast-growing challenger in Europe requiring proactive pricing defense.\n"
            ),
            saved_scenarios[1].id,
            users["analyst"].id,
            "draft",
        ),
    ]
    for title, summary, md, sc_id, author_id, st in reports_spec:
        db.add(
            Report(
                company_id=apex_id,
                scenario_id=sc_id,
                author_id=author_id,
                title=title,
                executive_summary=summary,
                content_markdown=md,
                status=st,
            )
        )

    # 10. Audit Log Entry
    db.add(
        AuditLog(
            actor_id=users["admin"].id,
            action="SYSTEM_SEED",
            entity_type="database",
            entity_id="stratos",
            details_json=json.dumps(
                {"financial_records": len(fin_objs), "macro_indicators": len(macro_objs)}
            ),
        )
    )
    db.commit()

    return {
        "roles": len(roles),
        "users": len(users),
        "companies": len(companies),
        "macro_indicators": len(macro_objs),
        "financial_records": len(fin_objs),
        "alert_thresholds": len(thresholds_spec),
        "anomalies": len(anomalies_spec),
        "scenarios": len(saved_scenarios),
        "reports": len(reports_spec),
    }


def seed_if_empty(db: Session) -> dict[str, int] | None:
    """Ensure schema is migrated and seed only when database has no users yet."""
    bind = db.get_bind()
    existing_tables = set(inspect(bind).get_table_names())
    expected_tables = set(Base.metadata.tables.keys())
    if not expected_tables.issubset(existing_tables) or "alembic_version" not in existing_tables:
        upgrade_db_to_head(bind)
    if db.query(User).first() is not None:
        return None
    return reset_and_seed_db(db, drop_tables=False)


def main() -> None:
    parser = argparse.ArgumentParser(description="Seed or reset StratOS PostgreSQL database.")
    parser.add_argument(
        "--reset",
        action="store_true",
        help="Truncate all tables, reset sequences, and re-seed deterministically",
    )
    parser.add_argument(
        "--drop-schema",
        action="store_true",
        help="Drop all tables, recreate schema, and re-seed deterministically",
    )
    args = parser.parse_args()

    ensure_database_exists(settings.database_url)
    wait_for_db(engine)
    if not args.drop_schema:
        upgrade_db_to_head(engine)
    with SessionLocal() as db:
        if args.drop_schema:
            counts = reset_and_seed_db(db, drop_tables=True, recreate_schema=True)
            print(f"[OK] Recreated schema and seeded StratOS PostgreSQL database: {counts}")
        elif args.reset:
            counts = reset_and_seed_db(db, drop_tables=True)
            print(f"[OK] Reset and seeded StratOS PostgreSQL database: {counts}")
        else:
            counts = seed_if_empty(db)
            if counts is None:
                print("[OK] StratOS PostgreSQL database already seeded (idempotent no-op).")
            else:
                print(f"[OK] Initialized empty StratOS PostgreSQL database: {counts}")


if __name__ == "__main__":
    main()
