"""Hybrid ML (IsolationForest) + rolling 6-month Z-score + alert threshold anomaly detection engine."""

from __future__ import annotations

import json
import math
from collections import defaultdict
from dataclasses import dataclass
from datetime import date

import numpy as np
from sklearn.ensemble import IsolationForest
from sqlalchemy.orm import Session

from app.models.entities import AlertThreshold, Anomaly, AuditLog, Company, FinancialRecord

DEFAULT_THRESHOLDS: dict[str, tuple[float, float]] = {
    "revenue_plan_miss_pct": (-8.0, -15.0),
    "ebitda_margin_min_pct": (18.0, 12.0),
    "cash_flow_zscore": (-1.8, -2.5),
    "market_share_drop_pct": (-1.5, -2.5),
}


@dataclass(slots=True)
class CandidateAnomaly:
    company_id: int
    financial_record_id: int
    period_date: date
    region: str
    product_line: str
    metric_name: str
    actual_value: float
    expected_value: float
    anomaly_score: float
    detection_method: str
    severity: str
    title: str
    summary: str


def _load_thresholds(db: Session, company_id: int) -> dict[str, tuple[float, float]]:
    resolved = dict(DEFAULT_THRESHOLDS)
    global_rows = db.query(AlertThreshold).filter(AlertThreshold.company_id.is_(None)).all()
    for row in global_rows:
        resolved[row.metric_key] = (float(row.warn_value), float(row.critical_value))

    company_rows = db.query(AlertThreshold).filter(AlertThreshold.company_id == company_id).all()
    for row in company_rows:
        resolved[row.metric_key] = (float(row.warn_value), float(row.critical_value))
    return resolved


def _safe_margin_pct(numerator: float, denominator: float) -> float:
    if denominator <= 1e-6:
        return 0.0
    return (numerator / denominator) * 100.0


def _detect_for_company(
    db: Session,
    company: Company,
    records: list[FinancialRecord],
) -> list[CandidateAnomaly]:
    if not records:
        return []

    thresholds = _load_thresholds(db, company.id)
    rev_warn, rev_crit = thresholds["revenue_plan_miss_pct"]
    ebitda_warn, ebitda_crit = thresholds["ebitda_margin_min_pct"]
    ocf_z_warn, ocf_z_crit = thresholds["cash_flow_zscore"]
    share_warn, share_crit = thresholds["market_share_drop_pct"]

    candidates: list[CandidateAnomaly] = []

    # Organize chronologically per (region, product_line) segment for 6-month rolling statistics
    by_segment: dict[tuple[str, str], list[FinancialRecord]] = defaultdict(list)
    for rec in records:
        by_segment[(rec.region, rec.product_line)].append(rec)

    rolling_context: dict[int, dict[str, float]] = {}

    for (region, product_line), seg_recs in by_segment.items():
        seg_recs.sort(key=lambda r: r.period_date)
        rev_hist: list[float] = []
        ocf_hist: list[float] = []
        margin_hist: list[float] = []
        share_hist: list[float] = []

        for rec in seg_recs:
            rev_var_pct = (
                ((rec.revenue_actual - rec.revenue_plan) / rec.revenue_plan) * 100.0
                if rec.revenue_plan > 1e-6
                else 0.0
            )
            ebitda_margin_pct = _safe_margin_pct(rec.ebitda, rec.revenue_actual)
            gross_margin_pct = _safe_margin_pct(rec.revenue_actual - rec.cogs, rec.revenue_actual)

            # Prior 6-month rolling baselines (excluding current point to prevent self-masking)
            rev_window = rev_hist[-6:]
            ocf_window = ocf_hist[-6:]
            margin_window = margin_hist[-6:]
            share_window = share_hist[-6:]

            rev_mean = float(np.mean(rev_window)) if rev_window else rec.revenue_plan
            ocf_mean = float(np.mean(ocf_window)) if ocf_window else rec.operating_cash_flow
            ocf_std = float(np.std(ocf_window, ddof=0)) if len(ocf_window) >= 4 else 0.0
            margin_mean = float(np.mean(margin_window)) if margin_window else ebitda_margin_pct
            share_mean = float(np.mean(share_window)) if share_window else rec.market_share_pct
            share_std = float(np.std(share_window, ddof=0)) if len(share_window) >= 4 else 0.0

            # Stabilize standard deviation with a minimum 8% floor of mean to prevent seasonal false positives
            ocf_denom = max(ocf_std, abs(ocf_mean) * 0.12, 0.05)
            ocf_z = (rec.operating_cash_flow - ocf_mean) / ocf_denom if len(ocf_window) >= 4 else 0.0

            share_drop = rec.market_share_pct - share_mean if len(share_window) >= 4 else 0.0
            share_denom = max(share_std, 0.65)
            share_z = share_drop / share_denom if len(share_window) >= 4 else 0.0

            rev_ratio = (rec.revenue_actual - rev_mean) / max(abs(rev_mean), 0.1)
            ocf_ratio = (rec.operating_cash_flow - ocf_mean) / max(abs(ocf_mean), 0.1)

            rolling_context[rec.id] = {
                "rev_var_pct": rev_var_pct,
                "ebitda_margin_pct": ebitda_margin_pct,
                "gross_margin_pct": gross_margin_pct,
                "margin_delta": ebitda_margin_pct - margin_mean,
                "margin_mean": margin_mean,
                "ocf_mean": ocf_mean,
                "ocf_z": ocf_z,
                "rev_ratio": rev_ratio,
                "ocf_ratio": ocf_ratio,
                "share_mean": share_mean,
                "share_drop": share_drop,
            }

            # Rule 1: Revenue vs Plan miss threshold
            if rev_var_pct <= rev_warn:
                is_critical = rev_var_pct <= rev_crit
                severity = "critical" if is_critical else "high"
                score = round(max(-1.0, min(-0.35, rev_var_pct / 30.0)), 3)
                candidates.append(
                    CandidateAnomaly(
                        company_id=company.id,
                        financial_record_id=rec.id,
                        period_date=rec.period_date,
                        region=region,
                        product_line=product_line,
                        metric_name="revenue_plan_variance",
                        actual_value=round(rec.revenue_actual, 2),
                        expected_value=round(rec.revenue_plan, 2),
                        anomaly_score=score,
                        detection_method="threshold_rule",
                        severity=severity,
                        title=f"{region} {product_line} Revenue Plan Shortfall ({rev_var_pct:.1f}%)",
                        summary=(
                            f"Actual revenue (${rec.revenue_actual:.2f}M) missed plan (${rec.revenue_plan:.2f}M) "
                            f"by {abs(rev_var_pct):.1f}% in {rec.period_date.strftime('%Y-%m')}, breaching the "
                            f"{'critical' if is_critical else 'warning'} threshold."
                        ),
                    )
                )

            # Rule 2: EBITDA margin compression threshold (anchored to segment baseline)
            margin_compressed = (
                ebitda_margin_pct <= ebitda_crit
                or (ebitda_margin_pct <= ebitda_warn and (ebitda_margin_pct - margin_mean) <= -4.5)
            )
            if margin_compressed and (ebitda_margin_pct - margin_mean) <= -3.5:
                is_critical = ebitda_margin_pct <= ebitda_crit
                severity = "critical" if is_critical else "high"
                score = round(max(-1.0, min(-0.4, (ebitda_margin_pct - margin_mean) / 25.0)), 3)
                candidates.append(
                    CandidateAnomaly(
                        company_id=company.id,
                        financial_record_id=rec.id,
                        period_date=rec.period_date,
                        region=region,
                        product_line=product_line,
                        metric_name="ebitda_margin",
                        actual_value=round(ebitda_margin_pct, 2),
                        expected_value=round(margin_mean, 2),
                        anomaly_score=score,
                        detection_method="threshold_rule",
                        severity=severity,
                        title=f"{region} {product_line} EBITDA Margin Compression ({ebitda_margin_pct:.1f}%)",
                        summary=(
                            f"EBITDA margin fell to {ebitda_margin_pct:.1f}% versus 6-month baseline "
                            f"{margin_mean:.1f}% in {rec.period_date.strftime('%Y-%m')} due to cost pressure "
                            f"and revenue softness."
                        ),
                    )
                )

            # Rule 3: 6-month rolling Z-score on Operating Cash Flow (seasonality-adjusted via plan ratio)
            ocf_plan_ratio = (
                rec.operating_cash_flow / max(rec.revenue_plan, 0.1)
                if rec.revenue_plan > 1e-6
                else 0.0
            )
            ocf_expected_from_mean = ocf_mean * (rec.revenue_plan / max(rev_mean, 0.1)) if rev_mean > 0.1 else ocf_mean
            ocf_adj_ratio = (
                (rec.operating_cash_flow - ocf_expected_from_mean) / max(abs(ocf_expected_from_mean), 0.1)
            )
            if len(ocf_window) >= 4 and ocf_z <= ocf_z_warn and ocf_adj_ratio <= -0.28 and ocf_plan_ratio < 0.35:
                is_critical = ocf_z <= ocf_z_crit or ocf_adj_ratio <= -0.42
                severity = "critical" if is_critical else "high"
                score = round(max(-1.0, min(-0.35, ocf_z / 4.0)), 3)
                candidates.append(
                    CandidateAnomaly(
                        company_id=company.id,
                        financial_record_id=rec.id,
                        period_date=rec.period_date,
                        region=region,
                        product_line=product_line,
                        metric_name="operating_cash_flow",
                        actual_value=round(rec.operating_cash_flow, 2),
                        expected_value=round(ocf_expected_from_mean, 2),
                        anomaly_score=score,
                        detection_method="rolling_zscore",
                        severity=severity,
                        title=f"{region} {product_line} Operating Cash Flow Stress ({ocf_z:.2f} sigma)",
                        summary=(
                            f"Operating cash flow dropped to ${rec.operating_cash_flow:.2f}M against a "
                            f"plan-adjusted 6-month baseline of ${ocf_expected_from_mean:.2f}M (Z-score {ocf_z:.2f})."
                        ),
                    )
                )

            # Rule 4: Market share erosion vs 6-month baseline
            if len(share_window) >= 4 and share_drop <= share_crit and share_z <= -2.5:
                severity = "high" if share_drop <= share_crit - 0.5 else "medium"
                score = round(max(-1.0, min(-0.3, share_drop / 5.0)), 3)
                candidates.append(
                    CandidateAnomaly(
                        company_id=company.id,
                        financial_record_id=rec.id,
                        period_date=rec.period_date,
                        region=region,
                        product_line=product_line,
                        metric_name="market_share_pct",
                        actual_value=round(rec.market_share_pct, 2),
                        expected_value=round(share_mean, 2),
                        anomaly_score=score,
                        detection_method="rolling_zscore",
                        severity=severity,
                        title=f"{region} {product_line} Market Share Erosion ({share_drop:.1f} pp)",
                        summary=(
                            f"Segment market share declined to {rec.market_share_pct:.1f}% versus 6-month "
                            f"average {share_mean:.1f}% ({share_drop:.1f} pp) in {rec.period_date.strftime('%Y-%m')}."
                        ),
                    )
                )
            elif len(share_window) >= 4 and share_drop <= share_warn and share_z <= -3.2:
                score = round(max(-1.0, min(-0.25, share_drop / 5.0)), 3)
                candidates.append(
                    CandidateAnomaly(
                        company_id=company.id,
                        financial_record_id=rec.id,
                        period_date=rec.period_date,
                        region=region,
                        product_line=product_line,
                        metric_name="market_share_pct",
                        actual_value=round(rec.market_share_pct, 2),
                        expected_value=round(share_mean, 2),
                        anomaly_score=score,
                        detection_method="rolling_zscore",
                        severity="medium",
                        title=f"{region} {product_line} Market Share Pullback ({share_drop:.1f} pp)",
                        summary=(
                            f"Market share dipped to {rec.market_share_pct:.1f}% versus 6-month rolling "
                            f"mean {share_mean:.1f}% (Z-score {share_z:.2f})."
                        ),
                    )
                )

            rev_hist.append(rec.revenue_actual)
            ocf_hist.append(rec.operating_cash_flow)
            margin_hist.append(ebitda_margin_pct)
            share_hist.append(rec.market_share_pct)

    # Rule 5: Multivariate IsolationForest per company on segment-centered financial features
    if len(records) >= 12:
        # Compute product_line median gross/ebitda margins so structural hardware vs software differences
        # do not distort multivariate outlier scoring.
        prod_ebitda_medians: dict[str, float] = {}
        prod_gross_medians: dict[str, float] = {}
        by_product: dict[str, list[FinancialRecord]] = defaultdict(list)
        for rec in records:
            by_product[rec.product_line].append(rec)
        for prod, precs in by_product.items():
            prod_ebitda_medians[prod] = float(
                np.median([_safe_margin_pct(r.ebitda, r.revenue_actual) for r in precs])
            )
            prod_gross_medians[prod] = float(
                np.median([_safe_margin_pct(r.revenue_actual - r.cogs, r.revenue_actual) for r in precs])
            )

        feature_rows: list[list[float]] = []
        for rec in records:
            ctx = rolling_context[rec.id]
            profit_var = (
                (rec.net_profit_actual - rec.net_profit_plan) / max(abs(rec.net_profit_plan), 0.1)
            )
            profit_var = max(-5.0, min(5.0, profit_var))
            cash_conv = rec.operating_cash_flow / max(abs(rec.ebitda), 0.1)
            cash_conv = max(-5.0, min(5.0, cash_conv))

            feature_rows.append(
                [
                    ctx["rev_var_pct"] / 100.0,
                    (ctx["ebitda_margin_pct"] - prod_ebitda_medians[rec.product_line]) / 100.0,
                    (ctx["gross_margin_pct"] - prod_gross_medians[rec.product_line]) / 100.0,
                    profit_var,
                    cash_conv,
                    max(-3.0, min(3.0, ctx["rev_ratio"])),
                    max(-3.0, min(3.0, ctx["ocf_ratio"])),
                ]
            )

        matrix = np.asarray(feature_rows, dtype=np.float64)
        matrix = np.nan_to_num(matrix, nan=0.0, posinf=3.0, neginf=-3.0)

        model = IsolationForest(
            n_estimators=120,
            contamination=0.015,
            random_state=42,
        )
        preds = model.fit_predict(matrix)
        scores = model.decision_function(matrix)

        for idx, rec in enumerate(records):
            if preds[idx] != -1:
                continue
            raw_score = float(scores[idx])
            if not math.isfinite(raw_score) or raw_score >= -0.02:
                continue

            ctx = rolling_context[rec.id]
            # Focus strictly on adverse business risk outliers rather than positive revenue beats
            is_adverse = (
                ctx["rev_var_pct"] <= -8.0
                or ctx["margin_delta"] <= -5.0
                or ctx["ocf_ratio"] <= -0.22
            )
            if not is_adverse:
                continue

            if ctx["margin_delta"] <= -6.0:
                metric_name = "ebitda_margin"
                actual_val = round(ctx["ebitda_margin_pct"], 2)
                expected_val = round(ctx["margin_mean"], 2)
            elif ctx["ocf_ratio"] <= -0.25:
                metric_name = "operating_cash_flow"
                actual_val = round(rec.operating_cash_flow, 2)
                expected_val = round(ctx["ocf_mean"], 2)
            else:
                metric_name = "multivariate_risk"
                actual_val = round(rec.revenue_actual, 2)
                expected_val = round(rec.revenue_plan, 2)

            if raw_score <= -0.10 or ctx["rev_var_pct"] <= -18.0 or ctx["ebitda_margin_pct"] <= 5.0:
                severity = "critical"
            elif raw_score <= -0.05 or ctx["rev_var_pct"] <= -12.0:
                severity = "high"
            else:
                severity = "medium"

            normalized_score = round(max(-0.99, min(-0.35, raw_score * 5.0 - 0.35)), 3)
            candidates.append(
                CandidateAnomaly(
                    company_id=company.id,
                    financial_record_id=rec.id,
                    period_date=rec.period_date,
                    region=rec.region,
                    product_line=rec.product_line,
                    metric_name=metric_name,
                    actual_value=actual_val,
                    expected_value=expected_val,
                    anomaly_score=normalized_score,
                    detection_method="isolation_forest",
                    severity=severity,
                    title=f"{rec.region} {rec.product_line} Multivariate Risk Outlier",
                    summary=(
                        f"IsolationForest detected a multi-metric deterioration in {rec.period_date.strftime('%Y-%m')}: "
                        f"revenue variance {ctx['rev_var_pct']:.1f}%, EBITDA margin {ctx['ebitda_margin_pct']:.1f}%, "
                        f"and cash-flow shift {ctx['ocf_ratio'] * 100.0:.1f}%."
                    ),
                )
            )

    return candidates


def run_anomaly_scan(
    db: Session,
    *,
    actor_id: int,
    company_id: int | None = None,
) -> tuple[int, int, int]:
    """Run hybrid anomaly scan and idempotently persist new detections.

    Returns (scanned_records, new_anomalies, total_open_anomalies).
    """
    comp_query = db.query(Company)
    if company_id is not None:
        comp_query = comp_query.filter(Company.id == company_id)
    companies = comp_query.order_by(Company.id.asc()).all()
    if not companies:
        return 0, 0, 0

    company_ids = [c.id for c in companies]

    existing_keys: set[tuple[int, date, str, str, str]] = {
        (row.company_id, row.period_date, row.region, row.product_line, row.metric_name)
        for row in db.query(
            Anomaly.company_id,
            Anomaly.period_date,
            Anomaly.region,
            Anomaly.product_line,
            Anomaly.metric_name,
        )
        .filter(Anomaly.company_id.in_(company_ids))
        .all()
    }

    scanned_records = 0
    new_anomalies = 0

    for comp in companies:
        records = (
            db.query(FinancialRecord)
            .filter(FinancialRecord.company_id == comp.id)
            .order_by(FinancialRecord.period_date.asc(), FinancialRecord.id.asc())
            .all()
        )
        scanned_records += len(records)
        candidates = _detect_for_company(db, comp, records)

        # Prefer IsolationForest / highest severity when multiple methods flag the same metric key
        severity_rank = {"critical": 4, "high": 3, "medium": 2, "low": 1}
        candidates.sort(
            key=lambda c: (
                severity_rank.get(c.severity, 0),
                1 if c.detection_method == "isolation_forest" else 0,
                abs(c.anomaly_score),
            ),
            reverse=True,
        )

        for cand in candidates:
            dedup_key = (
                cand.company_id,
                cand.period_date,
                cand.region,
                cand.product_line,
                cand.metric_name,
            )
            if dedup_key in existing_keys:
                continue

            existing_keys.add(dedup_key)
            db.add(
                Anomaly(
                    company_id=cand.company_id,
                    financial_record_id=cand.financial_record_id,
                    assigned_to_id=None,
                    period_date=cand.period_date,
                    region=cand.region,
                    product_line=cand.product_line,
                    metric_name=cand.metric_name,
                    actual_value=cand.actual_value,
                    expected_value=cand.expected_value,
                    anomaly_score=cand.anomaly_score,
                    detection_method=cand.detection_method,
                    severity=cand.severity,
                    status="open",
                    title=cand.title,
                    summary=cand.summary,
                    resolution_notes="",
                )
            )
            new_anomalies += 1

    db.flush()

    open_query = db.query(Anomaly).filter(Anomaly.status.in_(["open", "investigating"]))
    if company_id is not None:
        open_query = open_query.filter(Anomaly.company_id == company_id)
    total_open_anomalies = open_query.count()

    db.add(
        AuditLog(
            actor_id=actor_id,
            action="ANOMALY_SCAN",
            entity_type="anomaly",
            entity_id=str(company_id) if company_id is not None else "all",
            details_json=json.dumps(
                {
                    "company_id": company_id,
                    "scanned_records": scanned_records,
                    "new_anomalies": new_anomalies,
                    "total_open_anomalies": total_open_anomalies,
                }
            ),
        )
    )
    db.commit()

    return scanned_records, new_anomalies, total_open_anomalies
