"""Executive Decision Advisor with live DB grounding and 100% deterministic offline fallback (WP-03)."""

from __future__ import annotations

import hashlib
import json
import logging
import threading
import time
from collections import OrderedDict
from datetime import UTC, datetime
from typing import Any

import httpx
from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.runtime_flags import is_advisor_online_enabled
from app.models.entities import Anomaly, Company, FinancialRecord, ForecastRun, MacroIndicator, Scenario
from app.schemas.advisor import (
    AdvisorContextSnapshot,
    AdvisorLocale,
    AdvisorMode,
    AdvisorRecommendation,
    AdvisorResponse,
    AdvisorStatusResponse,
    RecommendationRiskLevel,
)
from app.services.content_i18n import (
    localize_anomaly_title,
    localize_scenario_name,
    localize_segment_label,
)

_RISK_LABELS_RU: dict[str, str] = {
    "low": "низкий",
    "moderate": "умеренный",
    "elevated": "повышенный",
    "high": "высокий",
    "critical": "критический",
}

_FORECAST_METRIC_LABELS_RU: dict[str, str] = {
    "revenue": "выручка",
    "net_profit": "чистая прибыль",
    "operating_cash_flow": "операционный денежный поток",
    "sales_volume": "объём продаж",
    "market_share_pct": "доля рынка",
}


def _utcnow() -> datetime:
    return datetime.now(UTC)


def _build_context_snapshot(
    db: Session,
    company_id: int,
    scenario_id: int | None,
    locale: AdvisorLocale = "en",
) -> tuple[Company, AdvisorContextSnapshot]:
    company = db.query(Company).filter(Company.id == company_id).first()
    if company is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Company not found.")

    monthly_rows = (
        db.query(
            FinancialRecord.period_date,
            func.sum(FinancialRecord.revenue_actual).label("rev"),
            func.sum(FinancialRecord.net_profit_actual).label("np"),
            func.sum(FinancialRecord.ebitda).label("ebitda"),
            func.avg(FinancialRecord.market_share_pct).label("share"),
        )
        .filter(FinancialRecord.company_id == company_id)
        .group_by(FinancialRecord.period_date)
        .order_by(FinancialRecord.period_date.asc())
        .all()
    )
    if not monthly_rows:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No financial records found for this company.",
        )

    last_12 = monthly_rows[-12:]
    prev_12 = monthly_rows[-24:-12] if len(monthly_rows) >= 24 else monthly_rows[:-12]
    latest_period = last_12[-1].period_date

    ltm_rev = sum(float(r.rev) for r in last_12)
    ltm_np = sum(float(r.np) for r in last_12)
    ltm_ebitda = sum(float(r.ebitda) for r in last_12)
    ltm_ebitda_margin_pct = (ltm_ebitda / max(ltm_rev, 1e-6)) * 100.0
    market_share_pct = sum(float(r.share) for r in last_12) / max(len(last_12), 1)

    if prev_12:
        prev_rev = sum(float(r.rev) for r in prev_12)
        revenue_yoy_pct = ((ltm_rev - prev_rev) / max(prev_rev, 1e-6)) * 100.0
    else:
        revenue_yoy_pct = 0.0

    if len(monthly_rows) >= 2:
        cur_rev = float(monthly_rows[-1].rev)
        prev_m_rev = float(monthly_rows[-2].rev)
        revenue_mom_pct = ((cur_rev - prev_m_rev) / max(prev_m_rev, 1e-6)) * 100.0
    else:
        revenue_mom_pct = 0.0

    # Worst-performing region/product segment by plan variance over the last 12 months
    recent_dates = [r.period_date for r in last_12]
    seg_rows = (
        db.query(
            FinancialRecord.region,
            FinancialRecord.product_line,
            func.sum(FinancialRecord.revenue_actual).label("rev_act"),
            func.sum(FinancialRecord.revenue_plan).label("rev_plan"),
        )
        .filter(
            FinancialRecord.company_id == company_id,
            FinancialRecord.period_date.in_(recent_dates),
        )
        .group_by(FinancialRecord.region, FinancialRecord.product_line)
        .all()
    )
    worst_label = "Consolidated"
    worst_var = 0.0
    if seg_rows:
        scored_segs: list[tuple[float, str]] = []
        for s in seg_rows:
            plan_v = float(s.rev_plan)
            var_pct = ((float(s.rev_act) - plan_v) / max(plan_v, 1e-6)) * 100.0
            scored_segs.append((var_pct, f"{s.region} / {s.product_line}"))
        scored_segs.sort(key=lambda item: item[0])
        worst_var, worst_label = scored_segs[0]

    # Open or investigating high/critical anomalies
    active_anomalies = (
        db.query(Anomaly)
        .filter(
            Anomaly.company_id == company_id,
            Anomaly.status.in_(("open", "investigating")),
            Anomaly.severity.in_(("high", "critical")),
        )
        .order_by(Anomaly.period_date.desc(), Anomaly.id.desc())
        .all()
    )
    open_high_anomalies = len(active_anomalies)
    top_anomaly_title = active_anomalies[0].title if active_anomalies else None

    # Competitor market share comparison over the same LTM window
    comp_rows = (
        db.query(
            Company.name,
            func.avg(FinancialRecord.market_share_pct).label("avg_share"),
        )
        .join(FinancialRecord, FinancialRecord.company_id == Company.id)
        .filter(
            Company.id != company_id,
            FinancialRecord.period_date.in_(recent_dates),
        )
        .group_by(Company.id, Company.name)
        .order_by(func.avg(FinancialRecord.market_share_pct).desc())
        .all()
    )
    top_competitor_name: str | None = None
    competitor_share_gap_pp = 0.0
    if comp_rows:
        top_competitor_name = str(comp_rows[0].name)
        competitor_share_gap_pp = market_share_pct - float(comp_rows[0].avg_share)

    # Latest ML forecast run (if any)
    latest_run = (
        db.query(ForecastRun)
        .filter(ForecastRun.company_id == company_id)
        .order_by(ForecastRun.created_at.desc(), ForecastRun.id.desc())
        .first()
    )
    latest_forecast_metric: str | None = None
    latest_forecast_delta_pct: float | None = None
    if latest_run is not None:
        latest_forecast_metric = latest_run.target_metric
        raw_preds = json.loads(latest_run.predictions_json or "{}")
        fpts = raw_preds if isinstance(raw_preds, list) else raw_preds.get("forecast_points", [])
        hpts = [] if isinstance(raw_preds, list) else raw_preds.get("historical_points", [])
        if fpts and hpts:
            f_avg = sum(float(p["point_pred"]) for p in fpts) / len(fpts)
            h_tail = hpts[-min(12, len(hpts)) :]
            h_avg = sum(float(p["actual"]) for p in h_tail) / len(h_tail)
            if abs(h_avg) > 1e-6:
                latest_forecast_delta_pct = round(((f_avg - h_avg) / abs(h_avg)) * 100.0, 2)

    # Optional selected What-If scenario
    selected_scenario_name: str | None = None
    selected_scenario_profit_delta_pct: float | None = None
    selected_scenario_risk: str | None = None
    if scenario_id is not None:
        sc = db.query(Scenario).filter(Scenario.id == scenario_id).first()
        if sc is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scenario not found.")
        selected_scenario_name = sc.name
        selected_scenario_risk = sc.breakeven_risk_level
        base_t = json.loads(sc.baseline_totals_json or "{}")
        proj_t = json.loads(sc.projected_totals_json or "{}")
        base_np = float(base_t.get("net_profit", 0.0))
        proj_np = float(proj_t.get("net_profit", 0.0))
        if abs(base_np) > 1e-6:
            selected_scenario_profit_delta_pct = round(((proj_np - base_np) / abs(base_np)) * 100.0, 2)

    # Latest FRED macro readings
    macro_latest = (
        db.query(MacroIndicator)
        .filter(
            MacroIndicator.period_date == latest_period,
            MacroIndicator.series_code.in_(("FED_FUNDS", "CPI_YOY")),
        )
        .all()
    )
    macro_vals = {m.series_code: float(m.value) for m in macro_latest}
    if "FED_FUNDS" not in macro_vals:
        latest_fed_row = (
            db.query(MacroIndicator)
            .filter(MacroIndicator.series_code == "FED_FUNDS")
            .order_by(MacroIndicator.period_date.desc())
            .first()
        )
        macro_vals["FED_FUNDS"] = float(latest_fed_row.value) if latest_fed_row else 3.25
    if "CPI_YOY" not in macro_vals:
        latest_cpi_row = (
            db.query(MacroIndicator)
            .filter(MacroIndicator.series_code == "CPI_YOY")
            .order_by(MacroIndicator.period_date.desc())
            .first()
        )
        macro_vals["CPI_YOY"] = float(latest_cpi_row.value) if latest_cpi_row else 2.2

    localized_worst_label = localize_segment_label(worst_label, locale)
    localized_top_anomaly = (
        localize_anomaly_title(top_anomaly_title, locale) if top_anomaly_title else None
    )
    localized_scenario_name = (
        localize_scenario_name(selected_scenario_name, locale)
        if selected_scenario_name
        else None
    )

    snapshot = AdvisorContextSnapshot(
        latest_period=latest_period.isoformat(),
        ltm_revenue=round(ltm_rev, 2),
        ltm_net_profit=round(ltm_np, 2),
        ltm_ebitda_margin_pct=round(ltm_ebitda_margin_pct, 2),
        revenue_yoy_pct=round(revenue_yoy_pct, 2),
        revenue_mom_pct=round(revenue_mom_pct, 2),
        worst_segment_label=localized_worst_label,
        worst_segment_variance_pct=round(worst_var, 2),
        open_high_anomalies=open_high_anomalies,
        top_anomaly_title=localized_top_anomaly,
        market_share_pct=round(market_share_pct, 2),
        top_competitor_name=top_competitor_name,
        competitor_share_gap_pp=round(competitor_share_gap_pp, 2),
        latest_forecast_metric=latest_forecast_metric,
        latest_forecast_delta_pct=latest_forecast_delta_pct,
        selected_scenario_name=localized_scenario_name,
        selected_scenario_profit_delta_pct=selected_scenario_profit_delta_pct,
        selected_scenario_risk=selected_scenario_risk,
        latest_fed_funds=round(macro_vals["FED_FUNDS"], 2),
        latest_cpi_yoy=round(macro_vals["CPI_YOY"], 2),
    )
    return company, snapshot


logger = logging.getLogger(__name__)


def _strip_code_fence(text: str) -> str:
    cleaned = text.strip()
    if cleaned.startswith("```"):
        lines = cleaned.splitlines()
        if len(lines) >= 2 and lines[-1].strip() == "```":
            cleaned = "\n".join(lines[1:-1]).strip()
    return cleaned


def _parse_llm_payload(
    content: str,
    locale: AdvisorLocale,
) -> tuple[str, list[AdvisorRecommendation], list[str]] | None:
    parsed = json.loads(_strip_code_fence(content))
    summary = str(parsed["executive_summary"]).strip()
    raw_recs = parsed["recommendations"]
    if not summary or not isinstance(raw_recs, list) or len(raw_recs) < 2:
        return None

    valid_risks = {"low", "moderate", "high", "critical"}
    recs: list[AdvisorRecommendation] = []
    for item in raw_recs[:4]:
        risk_raw = str(item.get("risk_level", "moderate")).lower()
        risk_clean: RecommendationRiskLevel = (
            risk_raw if risk_raw in valid_risks else "moderate"  # type: ignore[assignment]
        )
        recs.append(
            AdvisorRecommendation(
                title=str(item["title"]),
                action=str(item["action"]),
                rationale=str(item["rationale"]),
                cited_metrics=[str(m) for m in item.get("cited_metrics", [])[:4]],
                risk_level=risk_clean,
                expected_impact=str(item["expected_impact"]),
            )
        )

    prompts = [str(p) for p in parsed.get("follow_up_prompts", [])[:4]]
    if not prompts:
        prompts = _default_follow_up_prompts(locale)
    return summary, recs, prompts


def _try_external_llm(
    company_name: str,
    snapshot: AdvisorContextSnapshot,
    locale: AdvisorLocale,
    question: str | None,
) -> tuple[str, list[AdvisorRecommendation], list[str], str] | None:
    api_key = settings.llm_api_key.strip()
    base_url = settings.llm_base_url.strip().rstrip("/")
    if not api_key or not base_url:
        return None

    lang_instruction = (
        "Respond strictly in Russian (ru)." if locale == "ru" else "Respond strictly in English (en)."
    )
    user_prompt = (
        f"Company: {company_name}\n"
        f"Live PostgreSQL Financial Snapshot: {json.dumps(snapshot.model_dump())}\n"
        f"Executive Question: {question or 'Generate a comprehensive executive decision brief.'}\n"
        f"{lang_instruction}\n"
        "Return strict JSON with keys: executive_summary (string), "
        "recommendations (array of 3-4 objects with title, action, rationale, cited_metrics (list of strings), "
        "risk_level in low|moderate|high|critical, expected_impact), "
        "and follow_up_prompts (array of 4 short strings)."
    )

    model_chain = settings.llm_model_chain or ["default"]
    headers = {"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"}

    try:
        with httpx.Client(timeout=settings.llm_timeout_seconds) as client:
            for model_name in model_chain:
                payload: dict[str, Any] = {
                    "model": model_name,
                    "temperature": 0.2,
                    "response_format": {"type": "json_object"},
                    "messages": [
                        {
                            "role": "system",
                            "content": (
                                "You are StratOS Executive Decision Advisor. Ground every claim strictly "
                                "in the provided numeric snapshot. Output valid JSON only."
                            ),
                        },
                        {"role": "user", "content": user_prompt},
                    ],
                }
                if settings.llm_reasoning_effort.strip():
                    payload["reasoning_effort"] = settings.llm_reasoning_effort.strip()
                try:
                    resp = client.post(
                        f"{base_url}/chat/completions",
                        headers=headers,
                        json=payload,
                    )
                except httpx.HTTPError as exc:
                    logger.warning(
                        "Advisor model '%s' request error (%s); trying next fallback.",
                        model_name,
                        type(exc).__name__,
                    )
                    continue

                if resp.status_code in (401, 403):
                    logger.warning(
                        "Advisor authentication failed (HTTP %s); falling back offline immediately.",
                        resp.status_code,
                    )
                    return None

                if resp.status_code != 200:
                    logger.warning(
                        "Advisor model '%s' returned HTTP %s; trying next fallback.",
                        model_name,
                        resp.status_code,
                    )
                    continue

                try:
                    body = resp.json()
                    content = body["choices"][0]["message"]["content"]
                    parsed_result = _parse_llm_payload(content, locale)
                except (KeyError, IndexError, TypeError, ValueError) as exc:
                    logger.warning(
                        "Advisor model '%s' produced invalid payload (%s); trying next fallback.",
                        model_name,
                        type(exc).__name__,
                    )
                    continue

                if parsed_result is None:
                    logger.warning(
                        "Advisor model '%s' returned incomplete structure; trying next fallback.",
                        model_name,
                    )
                    continue

                summary, recs, prompts = parsed_result
                return summary, recs, prompts, model_name
    except Exception as exc:
        logger.warning("Advisor external client error (%s); falling back offline.", type(exc).__name__)

    return None


def _default_follow_up_prompts(locale: AdvisorLocale) -> list[str]:
    if locale == "ru":
        return [
            "Как восстановить маржу в наиболее отстающем сегменте за 2 квартала?",
            "Какие риски несет рост ключевой ставки и агрессия конкурентов?",
            "Какой рычаг ценообразования и OPEX даст максимальный рост прибыли?",
            "Как закрыть открытые критические аномалии и ускорить денежный поток?",
        ]
    return [
        "How should we recover margin in our worst-performing segment over the next two quarters?",
        "What downside risks emerge from interest-rate hikes and competitor discounting?",
        "Which pricing and OPEX efficiency levers maximize net profit without losing share?",
        "How should we prioritize open high-severity anomalies to protect cash conversion?",
    ]


def _detect_topic(question: str | None) -> str:
    if not question:
        return "brief"
    q = question.lower()
    if any(k in q for k in ("price", "margin", "opex", "cost", "profit", "цен", "марж", "прибыл", "затрат")):
        return "margin"
    if any(k in q for k in ("competit", "share", "rival", "market", "конкурент", "дол", "рын")):
        return "competitor"
    if any(k in q for k in ("rate", "inflation", "macro", "fed", "recession", "stress", "ставк", "инфляц", "макро", "стресс", "сценар")):
        return "macro_scenario"
    if any(k in q for k in ("anomal", "risk", "cash", "alert", "аномал", "риск", "денеж", "поток")):
        return "risk_cash"
    if any(k in q for k in ("forecast", "growth", "predict", "trend", "прогноз", "рост", "тренд")):
        return "forecast"
    return "brief"


def _build_offline_en(
    company_name: str,
    s: AdvisorContextSnapshot,
    question: str | None,
) -> tuple[str, list[AdvisorRecommendation], list[str]]:
    topic = _detect_topic(question)
    comp_label = s.top_competitor_name or "leading peer"
    gap_sign = "+" if s.competitor_share_gap_pp >= 0 else ""

    scenario_clause = ""
    if s.selected_scenario_name and s.selected_scenario_profit_delta_pct is not None:
        sc_sign = "+" if s.selected_scenario_profit_delta_pct >= 0 else ""
        scenario_clause = (
            f" Under selected scenario '{s.selected_scenario_name}', projected net profit shifts "
            f"{sc_sign}{s.selected_scenario_profit_delta_pct:.1f}% with {s.selected_scenario_risk} breakeven risk."
        )

    forecast_clause = ""
    if s.latest_forecast_metric and s.latest_forecast_delta_pct is not None:
        fc_sign = "+" if s.latest_forecast_delta_pct >= 0 else ""
        forecast_clause = (
            f" Latest ML forecast for {s.latest_forecast_metric} indicates {fc_sign}{s.latest_forecast_delta_pct:.1f}% "
            "run-rate change vs trailing 12 months."
        )

    if topic == "margin":
        summary = (
            f"Margin focus for {company_name}: LTM EBITDA margin is {s.ltm_ebitda_margin_pct:.1f}% on "
            f"${s.ltm_revenue:.1f}M revenue (${s.ltm_net_profit:.1f}M net profit), while "
            f"{s.worst_segment_label} trails plan by {s.worst_segment_variance_pct:.1f}%.{scenario_clause}"
        )
    elif topic == "competitor":
        summary = (
            f"Competitive posture for {company_name}: average market share stands at {s.market_share_pct:.1f}%, "
            f"a {gap_sign}{s.competitor_share_gap_pp:.1f}pp gap versus {comp_label}, backed by "
            f"{s.revenue_yoy_pct:+.1f}% YoY LTM revenue growth.{scenario_clause}"
        )
    elif topic == "macro_scenario":
        summary = (
            f"Macro & scenario readiness for {company_name}: latest FRED readings show Fed Funds at "
            f"{s.latest_fed_funds:.2f}% and CPI YoY at {s.latest_cpi_yoy:.2f}%. "
            f"LTM EBITDA margin of {s.ltm_ebitda_margin_pct:.1f}% provides resilience.{scenario_clause}{forecast_clause}"
        )
    elif topic == "risk_cash":
        summary = (
            f"Risk & liquidity diagnostic for {company_name}: {s.open_high_anomalies} high/critical anomalies "
            f"remain active as of {s.latest_period}, led by '{s.top_anomaly_title or s.worst_segment_label}'. "
            f"LTM net profit is ${s.ltm_net_profit:.1f}M with {s.ltm_ebitda_margin_pct:.1f}% EBITDA margin.{scenario_clause}"
        )
    else:
        summary = (
            f"{company_name} generated ${s.ltm_revenue:.1f}M LTM revenue ({s.revenue_yoy_pct:+.1f}% YoY, "
            f"{s.revenue_mom_pct:+.1f}% MoM) and ${s.ltm_net_profit:.1f}M net profit ({s.ltm_ebitda_margin_pct:.1f}% "
            f"EBITDA margin) through {s.latest_period}. Key watchpoints are {s.worst_segment_label} "
            f"({s.worst_segment_variance_pct:+.1f}% vs plan) and {s.open_high_anomalies} open high/critical "
            f"anomalies amid {s.latest_fed_funds:.2f}% Fed Funds and {s.latest_cpi_yoy:.2f}% CPI.{scenario_clause}{forecast_clause}"
        )

    rec_margin = AdvisorRecommendation(
        title=f"Remediate Plan Variance in {s.worst_segment_label}",
        action="Launch a 90-day supplier renegotiation and pricing-mix audit targeting the lagging segment.",
        rationale=(
            f"{s.worst_segment_label} delivered {s.worst_segment_variance_pct:+.1f}% variance against plan over the "
            f"past 12 months, dragging consolidated EBITDA margin ({s.ltm_ebitda_margin_pct:.1f}%)."
        ),
        cited_metrics=[
            f"{s.worst_segment_label}: {s.worst_segment_variance_pct:+.1f}% vs Plan",
            f"LTM EBITDA Margin: {s.ltm_ebitda_margin_pct:.1f}%",
            f"LTM Revenue: ${s.ltm_revenue:.1f}M",
        ],
        risk_level="high" if s.worst_segment_variance_pct <= -5.0 else "moderate",
        expected_impact="Recover +180 to +320 bps segment gross margin and lift annualized EBITDA by $8M–$14M.",
    )

    rec_comp = AdvisorRecommendation(
        title=f"Defend & Expand Share vs {comp_label}",
        action="Reallocate +3%–4% targeted marketing investment into high-margin Enterprise Cloud and Analytics renewals.",
        rationale=(
            f"Current market share is {s.market_share_pct:.1f}% ({gap_sign}{s.competitor_share_gap_pp:.1f}pp vs "
            f"{comp_label}) with {s.revenue_yoy_pct:+.1f}% YoY revenue growth supporting offensive share capture."
        ),
        cited_metrics=[
            f"Market Share: {s.market_share_pct:.1f}%",
            f"Gap vs {comp_label}: {gap_sign}{s.competitor_share_gap_pp:.1f}pp",
            f"Revenue YoY: {s.revenue_yoy_pct:+.1f}%",
        ],
        risk_level="moderate" if s.competitor_share_gap_pp < 0 else "low",
        expected_impact="Capture +0.6pp to +1.1pp incremental market share within 4 quarters while protecting renewal rates.",
    )

    if s.selected_scenario_name and s.selected_scenario_profit_delta_pct is not None:
        sc_risk: RecommendationRiskLevel = (
            "critical"
            if s.selected_scenario_risk == "critical"
            else ("high" if s.selected_scenario_risk == "elevated" else "moderate")
        )
        rec_macro = AdvisorRecommendation(
            title=f"Execute Guardrails for '{s.selected_scenario_name}'",
            action="Pair +2.5% disciplined pricing with 4%–5% OPEX automation to hedge interest-rate and inflation shocks.",
            rationale=(
                f"Selected scenario shifts net profit by {s.selected_scenario_profit_delta_pct:+.1f}% "
                f"(risk: {s.selected_scenario_risk}) against FRED Fed Funds of {s.latest_fed_funds:.2f}% "
                f"and CPI of {s.latest_cpi_yoy:.2f}%."
            ),
            cited_metrics=[
                f"Scenario Profit Delta: {s.selected_scenario_profit_delta_pct:+.1f}%",
                f"Breakeven Risk: {s.selected_scenario_risk}",
                f"Fed Funds: {s.latest_fed_funds:.2f}%",
                f"CPI YoY: {s.latest_cpi_yoy:.2f}%",
            ],
            risk_level=sc_risk,
            expected_impact="Reduce downside earnings volatility by 35% and preserve >20% EBITDA margin under rate shocks.",
        )
    else:
        fc_metric_chip = (
            f"ML Forecast ({s.latest_forecast_metric}): {s.latest_forecast_delta_pct:+.1f}%"
            if s.latest_forecast_metric and s.latest_forecast_delta_pct is not None
            else f"MoM Revenue Momentum: {s.revenue_mom_pct:+.1f}%"
        )
        rec_macro = AdvisorRecommendation(
            title="Optimize Capital & Pricing for Easing Macro Cycle",
            action="Lock medium-term cloud capacity contracts and deploy +2.5% selective enterprise list-price optimization.",
            rationale=(
                f"With FRED CPI at {s.latest_cpi_yoy:.2f}% and Fed Funds at {s.latest_fed_funds:.2f}%, financing drag is "
                f"moderating while LTM net profit reached ${s.ltm_net_profit:.1f}M."
            ),
            cited_metrics=[
                f"Fed Funds: {s.latest_fed_funds:.2f}%",
                f"CPI YoY: {s.latest_cpi_yoy:.2f}%",
                f"LTM Net Profit: ${s.ltm_net_profit:.1f}M",
                fc_metric_chip,
            ],
            risk_level="low" if s.latest_fed_funds < 4.0 else "moderate",
            expected_impact="Add +$16M to +$24M incremental net profit over the next 12 months with minimal volume churn.",
        )

    rec_risk = AdvisorRecommendation(
        title="Close Open High-Severity Anomalies & Protect Cash Conversion",
        action="Assign weekly FP&A owners to active alerts, tighten receivables collection terms, and enforce automated variance gates.",
        rationale=(
            f"{s.open_high_anomalies} high/critical anomalies are currently open/investigating"
            + (f", led by '{s.top_anomaly_title}'." if s.top_anomaly_title else ".")
            + f" Proactive triage safeguards ${s.ltm_net_profit:.1f}M annual earnings quality."
        ),
        cited_metrics=[
            f"Open High/Critical Anomalies: {s.open_high_anomalies}",
            f"Latest Period: {s.latest_period}",
            f"LTM Net Profit: ${s.ltm_net_profit:.1f}M",
        ],
        risk_level="critical" if s.open_high_anomalies >= 3 else ("high" if s.open_high_anomalies >= 1 else "low"),
        expected_impact="Shorten anomaly resolution cycle by 45% and improve operating cash conversion by +3.5pp.",
    )

    ordered = {
        "margin": [rec_margin, rec_macro, rec_risk, rec_comp],
        "competitor": [rec_comp, rec_margin, rec_macro, rec_risk],
        "macro_scenario": [rec_macro, rec_margin, rec_risk, rec_comp],
        "risk_cash": [rec_risk, rec_margin, rec_macro, rec_comp],
        "forecast": [rec_macro, rec_comp, rec_margin, rec_risk],
        "brief": [rec_margin, rec_comp, rec_macro, rec_risk],
    }[topic]

    return summary, ordered, _default_follow_up_prompts("en")


def _build_offline_ru(
    company_name: str,
    s: AdvisorContextSnapshot,
    question: str | None,
) -> tuple[str, list[AdvisorRecommendation], list[str]]:
    topic = _detect_topic(question)
    comp_label = s.top_competitor_name or "основного конкурента"
    gap_sign = "+" if s.competitor_share_gap_pp >= 0 else ""

    scenario_risk_ru = _RISK_LABELS_RU.get(s.selected_scenario_risk or "", s.selected_scenario_risk or "")
    forecast_metric_ru = _FORECAST_METRIC_LABELS_RU.get(
        s.latest_forecast_metric or "",
        s.latest_forecast_metric or "",
    )

    scenario_clause = ""
    if s.selected_scenario_name and s.selected_scenario_profit_delta_pct is not None:
        sc_sign = "+" if s.selected_scenario_profit_delta_pct >= 0 else ""
        scenario_clause = (
            f" В выбранном сценарии «{s.selected_scenario_name}» прогнозная чистая прибыль изменяется на "
            f"{sc_sign}{s.selected_scenario_profit_delta_pct:.1f}% при уровне риска безубыточности «{scenario_risk_ru}»."
        )

    forecast_clause = ""
    if s.latest_forecast_metric and s.latest_forecast_delta_pct is not None:
        fc_sign = "+" if s.latest_forecast_delta_pct >= 0 else ""
        forecast_clause = (
            f" Последний ML-прогноз по метрике «{forecast_metric_ru}» указывает на динамику "
            f"{fc_sign}{s.latest_forecast_delta_pct:.1f}% к среднему за 12 месяцев."
        )

    if topic == "margin":
        summary = (
            f"Фокус на маржинальности для {company_name}: маржа EBITDA за 12 мес. составляет "
            f"{s.ltm_ebitda_margin_pct:.1f}% при выручке ${s.ltm_revenue:.1f}M (чистая прибыль ${s.ltm_net_profit:.1f}M), "
            f"тогда как сегмент {s.worst_segment_label} отстает от плана на {s.worst_segment_variance_pct:.1f}%.{scenario_clause}"
        )
    elif topic == "competitor":
        summary = (
            f"Конкурентная позиция {company_name}: средняя доля рынка составляет {s.market_share_pct:.1f}% "
            f"(разрыв {gap_sign}{s.competitor_share_gap_pp:.1f} п.п. относительно {comp_label}) "
            f"при росте годовой выручки {s.revenue_yoy_pct:+.1f}% YoY.{scenario_clause}"
        )
    elif topic == "macro_scenario":
        summary = (
            f"Макроустойчивость и сценарии для {company_name}: актуальные показатели FRED — ставка ФРС "
            f"{s.latest_fed_funds:.2f}% и инфляция CPI {s.latest_cpi_yoy:.2f}% г/г. "
            f"Маржа EBITDA {s.ltm_ebitda_margin_pct:.1f}% формирует запас прочности.{scenario_clause}{forecast_clause}"
        )
    elif topic == "risk_cash":
        summary = (
            f"Диагностика рисков и ликвидности {company_name}: на {s.latest_period} открыто "
            f"{s.open_high_anomalies} аномалий высокого/критического уровня"
            + (f", ключевая — «{s.top_anomaly_title}»." if s.top_anomaly_title else ".")
            + f" Чистая прибыль LTM составляет ${s.ltm_net_profit:.1f}M.{scenario_clause}"
        )
    else:
        summary = (
            f"Компания {company_name} сформировала выручку LTM ${s.ltm_revenue:.1f}M ({s.revenue_yoy_pct:+.1f}% г/г, "
            f"{s.revenue_mom_pct:+.1f}% м/м) и чистую прибыль ${s.ltm_net_profit:.1f}M (маржа EBITDA "
            f"{s.ltm_ebitda_margin_pct:.1f}%) по состоянию на {s.latest_period}. Главные зоны внимания — "
            f"сегмент {s.worst_segment_label} ({s.worst_segment_variance_pct:+.1f}% к плану) и "
            f"{s.open_high_anomalies} открытых критических/высоких аномалий при ставке ФРС "
            f"{s.latest_fed_funds:.2f}% и CPI {s.latest_cpi_yoy:.2f}%.{scenario_clause}{forecast_clause}"
        )

    rec_margin = AdvisorRecommendation(
        title=f"Устранить отставание от плана в сегменте {s.worst_segment_label}",
        action="Провести 90-дневный пересмотр контрактов с поставщиками и аудит ценовой структуры в отстающем сегменте.",
        rationale=(
            f"Сегмент {s.worst_segment_label} показал отклонение {s.worst_segment_variance_pct:+.1f}% к плану "
            f"за последние 12 месяцев, сдерживая консолидированную маржу EBITDA ({s.ltm_ebitda_margin_pct:.1f}%)."
        ),
        cited_metrics=[
            f"{s.worst_segment_label}: {s.worst_segment_variance_pct:+.1f}% к плану",
            f"Маржа EBITDA (LTM): {s.ltm_ebitda_margin_pct:.1f}%",
            f"Выручка LTM: ${s.ltm_revenue:.1f}M",
        ],
        risk_level="high" if s.worst_segment_variance_pct <= -5.0 else "moderate",
        expected_impact="Восстановление валовой маржи сегмента на +180–320 б.п. и прирост EBITDA на $8M–$14M в год.",
    )

    rec_comp = AdvisorRecommendation(
        title=f"Укрепить долю рынка относительно {comp_label}",
        action="Перераспределить +3%–4% маркетингового бюджета в высокомаржинальные продления «Корпоративного облака» и «Аналитической платформы».",
        rationale=(
            f"Текущая доля рынка — {s.market_share_pct:.1f}% ({gap_sign}{s.competitor_share_gap_pp:.1f} п.п. к "
            f"{comp_label}), а годовой темп роста выручки {s.revenue_yoy_pct:+.1f}% позволяет ускорить захват доли."
        ),
        cited_metrics=[
            f"Доля рынка: {s.market_share_pct:.1f}%",
            f"Разрыв с {comp_label}: {gap_sign}{s.competitor_share_gap_pp:.1f} п.п.",
            f"Рост выручки г/г: {s.revenue_yoy_pct:+.1f}%",
        ],
        risk_level="moderate" if s.competitor_share_gap_pp < 0 else "low",
        expected_impact="Прирост доли рынка на +0.6–1.1 п.п. в горизонте 4 кварталов при сохранении маржинальности.",
    )

    if s.selected_scenario_name and s.selected_scenario_profit_delta_pct is not None:
        sc_risk: RecommendationRiskLevel = (
            "critical"
            if s.selected_scenario_risk == "critical"
            else ("high" if s.selected_scenario_risk == "elevated" else "moderate")
        )
        rec_macro = AdvisorRecommendation(
            title=f"Внедрить защитные меры для сценария «{s.selected_scenario_name}»",
            action="Совместить точечную индексацию цен (+2.5%) с автоматизацией OPEX (4%–5%) для хеджирования процентного риска.",
            rationale=(
                f"Выбранный сценарий меняет чистую прибыль на {s.selected_scenario_profit_delta_pct:+.1f}% "
                f"(риск: {scenario_risk_ru}) на фоне ставки ФРС {s.latest_fed_funds:.2f}% "
                f"и инфляции CPI {s.latest_cpi_yoy:.2f}%."
            ),
            cited_metrics=[
                f"Дельта прибыли сценария: {s.selected_scenario_profit_delta_pct:+.1f}%",
                f"Риск безубыточности: {scenario_risk_ru}",
                f"Ставка ФРС: {s.latest_fed_funds:.2f}%",
                f"CPI г/г: {s.latest_cpi_yoy:.2f}%",
            ],
            risk_level=sc_risk,
            expected_impact="Снижение волатильности прибыли на 35% и удержание маржи EBITDA выше 20% при шоке ставок.",
        )
    else:
        fc_metric_chip = (
            f"ML-прогноз ({forecast_metric_ru}): {s.latest_forecast_delta_pct:+.1f}%"
            if s.latest_forecast_metric and s.latest_forecast_delta_pct is not None
            else f"Импульс выручки м/м: {s.revenue_mom_pct:+.1f}%"
        )
        rec_macro = AdvisorRecommendation(
            title="Оптимизировать капитал и ценообразование в цикле снижения ставок",
            action="Зафиксировать среднесрочные облачные контракты и провести выборочную оптимизацию прайс-листа (+2.5%).",
            rationale=(
                f"При инфляции CPI {s.latest_cpi_yoy:.2f}% и ставке ФРС {s.latest_fed_funds:.2f}% долговая нагрузка "
                f"смягчается, а чистая прибыль LTM достигла ${s.ltm_net_profit:.1f}M."
            ),
            cited_metrics=[
                f"Ставка ФРС: {s.latest_fed_funds:.2f}%",
                f"CPI г/г: {s.latest_cpi_yoy:.2f}%",
                f"Чистая прибыль LTM: ${s.ltm_net_profit:.1f}M",
                fc_metric_chip,
            ],
            risk_level="low" if s.latest_fed_funds < 4.0 else "moderate",
            expected_impact="Дополнительный прирост чистой прибыли на +$16M–$24M за 12 месяцев без оттока клиентов.",
        )

    rec_risk = AdvisorRecommendation(
        title="Закрыть открытые критические аномалии и защитить денежный поток",
        action="Назначить ответственных аналитиков FP&A по каждому открытому инциденту и ускорить оборачиваемость дебиторской задолженности.",
        rationale=(
            f"В статусе «открыто/расследование» находится {s.open_high_anomalies} аномалий высокого/критического уровня"
            + (f", приоритетная — «{s.top_anomaly_title}»." if s.top_anomaly_title else ".")
            + f" Контроль отклонений защищает годовую прибыль ${s.ltm_net_profit:.1f}M."
        ),
        cited_metrics=[
            f"Открытых крит./выс. аномалий: {s.open_high_anomalies}",
            f"Последний период: {s.latest_period}",
            f"Чистая прибыль LTM: ${s.ltm_net_profit:.1f}M",
        ],
        risk_level="critical" if s.open_high_anomalies >= 3 else ("high" if s.open_high_anomalies >= 1 else "low"),
        expected_impact="Сокращение времени реакции на аномалии на 45% и рост конверсии операционного денежного потока на +3.5 п.п.",
    )

    ordered = {
        "margin": [rec_margin, rec_macro, rec_risk, rec_comp],
        "competitor": [rec_comp, rec_margin, rec_macro, rec_risk],
        "macro_scenario": [rec_macro, rec_margin, rec_risk, rec_comp],
        "risk_cash": [rec_risk, rec_margin, rec_macro, rec_comp],
        "forecast": [rec_macro, rec_comp, rec_margin, rec_risk],
        "brief": [rec_margin, rec_comp, rec_macro, rec_risk],
    }[topic]

    return summary, ordered, _default_follow_up_prompts("ru")


_CACHE_MAX_ENTRIES = 64
_cache_lock = threading.Lock()
_brief_cache: OrderedDict[tuple[str, int, int | None, str, str], tuple[float, AdvisorResponse]] = (
    OrderedDict()
)


def _is_llm_configured() -> bool:
    return bool(settings.llm_api_key.strip() and settings.llm_base_url.strip())


def _effective_mode() -> AdvisorMode:
    if is_advisor_online_enabled() and _is_llm_configured():
        return "llm"
    return "offline_analytical_engine"


def _snapshot_hash(snapshot: AdvisorContextSnapshot) -> str:
    canonical = json.dumps(snapshot.model_dump(), sort_keys=True, ensure_ascii=False)
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


def _prune_expired_cache(now_mono: float) -> None:
    ttl = max(0, int(settings.advisor_cache_ttl_seconds))
    if ttl <= 0:
        _brief_cache.clear()
        return
    expired = [k for k, (created_mono, _resp) in _brief_cache.items() if now_mono - created_mono >= ttl]
    for k in expired:
        _brief_cache.pop(k, None)


def _get_cached_brief(key: tuple[str, int, int | None, str, str]) -> AdvisorResponse | None:
    now_mono = time.monotonic()
    with _cache_lock:
        _prune_expired_cache(now_mono)
        entry = _brief_cache.get(key)
        if entry is None:
            return None
        _brief_cache.move_to_end(key)
        _created_mono, stored = entry
        return stored.model_copy(update={"cached": True})


def _store_cached_brief(key: tuple[str, int, int | None, str, str], response: AdvisorResponse) -> None:
    if int(settings.advisor_cache_ttl_seconds) <= 0:
        return
    now_mono = time.monotonic()
    with _cache_lock:
        _prune_expired_cache(now_mono)
        _brief_cache[key] = (now_mono, response.model_copy(update={"cached": False}))
        _brief_cache.move_to_end(key)
        while len(_brief_cache) > _CACHE_MAX_ENTRIES:
            _brief_cache.popitem(last=False)


def clear_advisor_cache() -> int:
    with _cache_lock:
        count = len(_brief_cache)
        _brief_cache.clear()
        return count


def get_advisor_status() -> AdvisorStatusResponse:
    now_mono = time.monotonic()
    with _cache_lock:
        _prune_expired_cache(now_mono)
        cached_count = len(_brief_cache)
    online_enabled = is_advisor_online_enabled()
    llm_configured = _is_llm_configured()
    effective: AdvisorMode = "llm" if (online_enabled and llm_configured) else "offline_analytical_engine"
    return AdvisorStatusResponse(
        online_enabled=online_enabled,
        llm_configured=llm_configured,
        effective_mode=effective,
        cache_ttl_seconds=max(0, int(settings.advisor_cache_ttl_seconds)),
        cached_entries=cached_count,
    )


def get_cached_advisor_brief(
    db: Session,
    company_id: int,
    *,
    scenario_id: int | None = None,
    locale: AdvisorLocale = "en",
) -> AdvisorResponse | None:
    _company, snapshot = _build_context_snapshot(db, company_id, scenario_id, locale=locale)
    mode_bucket = _effective_mode()
    cache_key = (mode_bucket, company_id, scenario_id, locale, _snapshot_hash(snapshot))
    return _get_cached_brief(cache_key)


def generate_advisor_response(
    db: Session,
    company_id: int,
    *,
    scenario_id: int | None = None,
    locale: AdvisorLocale = "en",
    question: str | None = None,
    refresh: bool = False,
) -> AdvisorResponse:
    company, snapshot = _build_context_snapshot(db, company_id, scenario_id, locale=locale)
    is_brief = question is None
    mode_bucket = _effective_mode()
    cache_key = (mode_bucket, company_id, scenario_id, locale, _snapshot_hash(snapshot))

    if is_brief and not refresh:
        cached_resp = _get_cached_brief(cache_key)
        if cached_resp is not None:
            return cached_resp

    llm_result = (
        _try_external_llm(company.name, snapshot, locale, question)
        if mode_bucket == "llm"
        else None
    )
    if llm_result is not None:
        summary, recs, prompts, model_used = llm_result
        mode: AdvisorMode = "llm"
    else:
        if locale == "ru":
            summary, recs, prompts = _build_offline_ru(company.name, snapshot, question)
        else:
            summary, recs, prompts = _build_offline_en(company.name, snapshot, question)
        mode = "offline_analytical_engine"
        model_used = None

    response = AdvisorResponse(
        mode=mode,
        model_used=model_used,
        cached=False,
        generated_at=_utcnow(),
        company_id=company.id,
        company_name=company.name,
        locale=locale,
        question=question,
        executive_summary=summary,
        context_snapshot=snapshot,
        recommendations=recs,
        follow_up_prompts=prompts,
    )

    if is_brief and mode == mode_bucket:
        _store_cached_brief(cache_key, response)

    return response
