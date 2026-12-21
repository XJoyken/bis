"""Strategic report auto-generation and safe Markdown / print-ready HTML export."""

from __future__ import annotations

import html
import json
import re
from collections import defaultdict
from datetime import date

from sqlalchemy.orm import Session

from app.models.entities import Anomaly, Company, FinancialRecord, MacroIndicator, Report, Scenario
from app.services.content_i18n import (
    SupportedLocale,
    localize_anomaly_fields,
    localize_macro_indicator_name,
    localize_product_line,
    localize_region,
    localize_report_fields,
    localize_scenario_name,
)

_RU_MONTHS = (
    "",
    "Янв",
    "Фев",
    "Мар",
    "Апр",
    "Май",
    "Июн",
    "Июл",
    "Авг",
    "Сен",
    "Окт",
    "Ноя",
    "Дек",
)

_SEVERITY_RU: dict[str, str] = {
    "critical": "КРИТИЧЕСКИЙ",
    "high": "ВЫСОКИЙ",
    "medium": "СРЕДНИЙ",
    "low": "НИЗКИЙ",
}

_ANOMALY_STATUS_RU: dict[str, str] = {
    "open": "открыто",
    "investigating": "расследование",
    "mitigated": "устранено",
    "dismissed": "отклонено",
}

_RISK_RU: dict[str, str] = {
    "low": "низкий",
    "moderate": "умеренный",
    "elevated": "повышенный",
    "critical": "критический",
}

_REPORT_STATUS_RU: dict[str, str] = {
    "draft": "ЧЕРНОВИК",
    "published": "ОПУБЛИКОВАН",
    "archived": "АРХИВ",
}


def _format_period_label_ru(start_date: date, end_date: date) -> str:
    return (
        f"{_RU_MONTHS[start_date.month]} {start_date.year} – "
        f"{_RU_MONTHS[end_date.month]} {end_date.year}"
    )


def build_safe_filename(title: str, ext: str) -> str:
    slug = re.sub(r"[^a-zA-Z0-9]+", "-", title.strip().lower()).strip("-")
    if not slug:
        slug = "stratos-report"
    return f"{slug[:64]}.{ext}"


def generate_auto_report(
    db: Session,
    *,
    company: Company,
    scenario: Scenario | None = None,
    locale: SupportedLocale = "en",
) -> tuple[str, str, str]:
    """Synthesize live database KPIs, open anomalies, macro context, and optional scenario into Markdown."""
    all_periods = sorted(
        {
            row[0]
            for row in db.query(FinancialRecord.period_date)
            .filter(FinancialRecord.company_id == company.id)
            .distinct()
            .all()
        }
    )
    recent_periods: list[date] = all_periods[-12:] if all_periods else []
    if locale == "ru":
        period_label = (
            _format_period_label_ru(recent_periods[0], recent_periods[-1])
            if recent_periods
            else "Текущий период"
        )
    else:
        period_label = (
            f"{recent_periods[0].strftime('%b %Y')} - {recent_periods[-1].strftime('%b %Y')}"
            if recent_periods
            else "Current Period"
        )

    records = (
        db.query(FinancialRecord)
        .filter(
            FinancialRecord.company_id == company.id,
            FinancialRecord.period_date.in_(recent_periods),
        )
        .all()
        if recent_periods
        else []
    )

    rev_actual = sum(r.revenue_actual for r in records)
    rev_plan = sum(r.revenue_plan for r in records)
    ebitda_total = sum(r.ebitda for r in records)
    net_profit_actual = sum(r.net_profit_actual for r in records)
    net_profit_plan = sum(r.net_profit_plan for r in records)
    ocf_total = sum(r.operating_cash_flow for r in records)
    avg_share = (sum(r.market_share_pct for r in records) / len(records)) if records else 0.0

    plan_attainment = (rev_actual / rev_plan * 100.0) if rev_plan > 1e-6 else 0.0
    ebitda_margin = (ebitda_total / rev_actual * 100.0) if rev_actual > 1e-6 else 0.0
    net_margin = (net_profit_actual / rev_actual * 100.0) if rev_actual > 1e-6 else 0.0

    rev_by_region: dict[str, float] = defaultdict(float)
    rev_by_product: dict[str, float] = defaultdict(float)
    for rec in records:
        rev_by_region[rec.region] += rec.revenue_actual
        rev_by_product[rec.product_line] += rec.revenue_actual

    top_region = max(rev_by_region.items(), key=lambda kv: kv[1])[0] if rev_by_region else "N/A"
    top_product = max(rev_by_product.items(), key=lambda kv: kv[1])[0] if rev_by_product else "N/A"

    # Active anomalies for this company
    severity_order = {"critical": 0, "high": 1, "medium": 2, "low": 3}
    active_anomalies = (
        db.query(Anomaly)
        .filter(Anomaly.company_id == company.id, Anomaly.status.in_(["open", "investigating"]))
        .order_by(Anomaly.period_date.desc(), Anomaly.id.desc())
        .all()
    )
    active_anomalies.sort(key=lambda a: (severity_order.get(a.severity, 9), -a.id))

    # Latest FRED macroeconomic snapshot
    latest_macro_date = (
        db.query(MacroIndicator.period_date)
        .order_by(MacroIndicator.period_date.desc())
        .limit(1)
        .scalar()
    )
    macro_rows = (
        db.query(MacroIndicator)
        .filter(MacroIndicator.period_date == latest_macro_date)
        .order_by(MacroIndicator.series_code.asc())
        .all()
        if latest_macro_date
        else []
    )

    if locale == "ru":
        top_region_ru = localize_region(top_region, "ru") if top_region != "N/A" else "Н/Д"
        top_product_ru = localize_product_line(top_product, "ru") if top_product != "N/A" else "Н/Д"

        title = f"Исполнительный стратегический обзор — {company.name} ({period_label})"
        executive_summary = (
            f"Выручка компании {company.name} за последние 12 месяцев составила ${rev_actual:.1f}M "
            f"({plan_attainment:.1f}% выполнения плана) при марже EBITDA {ebitda_margin:.1f}%, "
            f"операционном денежном потоке ${ocf_total:.1f}M и {len(active_anomalies)} активных "
            f"риск-оповещениях на контроле руководства."
        )

        md_lines = [
            f"# {title}",
            "",
            "## 1. Сводка ключевых KPI",
            f"- **Компания:** {company.name} (`{company.ticker}`) — {company.sector}",
            f"- **Отчётный период:** {period_label} ({len(records)} сегментных записей)",
            f"- **Лидирующий регион / продуктовая линейка:** {top_region_ru} / {top_product_ru}",
            "",
            "| Показатель KPI | Факт | План / Ориентир | Статус |",
            "| :--- | ---: | ---: | :--- |",
            f"| Выручка (12 мес.) | ${rev_actual:.2f}M | ${rev_plan:.2f}M | {plan_attainment:.1f}% выполнения плана |",
            f"| EBITDA и маржа | ${ebitda_total:.2f}M | маржа {ebitda_margin:.1f}% | Консолидировано |",
            f"| Чистая прибыль (12 мес.) | ${net_profit_actual:.2f}M | ${net_profit_plan:.2f}M | чистая маржа {net_margin:.1f}% |",
            f"| Операционный денежный поток | ${ocf_total:.2f}M | ср. доля {avg_share:.1f}% | Генерация денежного потока |",
            "",
            "## 2. Реестр активных аномалий и рисков",
        ]

        if active_anomalies:
            for anom in active_anomalies[:5]:
                loc_title, loc_summary, _ = localize_anomaly_fields(
                    anom.title,
                    anom.summary,
                    anom.resolution_notes,
                    "ru",
                )
                sev_label = _SEVERITY_RU.get(anom.severity, anom.severity.upper())
                status_label = _ANOMALY_STATUS_RU.get(anom.status, anom.status)
                reg_ru = localize_region(anom.region, "ru")
                prod_ru = localize_product_line(anom.product_line, "ru")
                md_lines.append(
                    f"- **[{sev_label} / {status_label}]** `{anom.period_date.isoformat()}` "
                    f"**{loc_title}** ({reg_ru} / {prod_ru}) — {loc_summary}"
                )
        else:
            md_lines.append("- Открытых или расследуемых аномалий для выбранной компании не обнаружено.")

        if scenario is not None:
            try:
                baseline = json.loads(scenario.baseline_totals_json or "{}")
                projected = json.loads(scenario.projected_totals_json or "{}")
            except json.JSONDecodeError:
                baseline = {}
                projected = {}
            sc_name_ru = localize_scenario_name(scenario.name, "ru")
            sc_risk_ru = _RISK_RU.get(scenario.breakeven_risk_level, scenario.breakeven_risk_level)
            md_lines.extend(
                [
                    "",
                    f"## 3. Связанный What-If сценарий: {sc_name_ru}",
                    f"- **Горизонт:** {scenario.horizon_months} мес. | **Риск безубыточности:** `{sc_risk_ru}`",
                    f"- **Рычаги:** Цена `{scenario.price_change_pct:+.1f}%`, Маркетинг `{scenario.marketing_change_pct:+.1f}%`, "
                    f"Эффективность затрат `{scenario.cost_efficiency_pct:+.1f}%`, Шок ставок `{scenario.rate_shock_bps:+.0f} б.п.`",
                    "",
                    "| Прогнозный показатель | Базовый уровень | Прогноз сценария | Дельта |",
                    "| :--- | ---: | ---: | ---: |",
                ]
            )
            for key, label, suffix in (
                ("revenue", "Выручка", "M"),
                ("net_profit", "Чистая прибыль", "M"),
                ("cash_flow", "Операционный денежный поток", "M"),
                ("market_share_pct", "Доля рынка", "%"),
            ):
                b_val = float(baseline.get(key, 0.0))
                p_val = float(projected.get(key, 0.0))
                delta = p_val - b_val
                prefix = "$" if suffix == "M" else ""
                md_lines.append(
                    f"| {label} | {prefix}{b_val:.1f}{suffix} | {prefix}{p_val:.1f}{suffix} | {delta:+.1f}{suffix} |"
                )

        md_lines.extend(["", "## 4. Макроэкономический контекст (FRED)"])
        if macro_rows:
            for m in macro_rows:
                ind_ru = localize_macro_indicator_name(m.series_code, m.indicator_name, "ru")
                unit_ru = "индекс" if m.unit == "index" else m.unit
                md_lines.append(
                    f"- **{ind_ru}** (`{m.series_code}`): {m.value:.2f} {unit_ru} "
                    f"(на {m.period_date.isoformat()})"
                )
        else:
            md_lines.append("- Макроэкономические данные не загружены.")

        md_lines.extend(
            [
                "",
                "## 5. Приоритетные рекомендации для совета директоров",
                f"1. Обеспечить приоритетную отработку {len(active_anomalies)} активных риск-инцидентов с фокусом на защиту маржинальности.",
                f"2. Усилить коммерческую поддержку направления **«{top_product_ru}»** в регионе **{top_region_ru}** для удержания темпов роста выручки.",
                "3. Пересмотреть квартальное ценообразование и буферы оборотного капитала с учётом предстоящей динамики макроэкономических ставок.",
            ]
        )

        return title, executive_summary, "\n".join(md_lines)

    title = f"Executive Strategic Brief — {company.name} ({period_label})"
    executive_summary = (
        f"Trailing 12-month revenue for {company.name} reached ${rev_actual:.1f}M "
        f"({plan_attainment:.1f}% of plan) with {ebitda_margin:.1f}% EBITDA margin, "
        f"${ocf_total:.1f}M operating cash flow, and {len(active_anomalies)} active risk alert(s) "
        f"tracked for management remediation."
    )

    md_lines: list[str] = [
        f"# {title}",
        "",
        "## 1. Executive KPI Summary",
        f"- **Company:** {company.name} (`{company.ticker}`) — {company.sector}",
        f"- **Reporting Window:** {period_label} ({len(records)} segment records)",
        f"- **Top Region / Product Line:** {top_region} / {top_product}",
        "",
        "| KPI Metric | Actual | Plan / Reference | Status |",
        "| :--- | ---: | ---: | :--- |",
        f"| Revenue (12M) | ${rev_actual:.2f}M | ${rev_plan:.2f}M | {plan_attainment:.1f}% attainment |",
        f"| EBITDA & Margin | ${ebitda_total:.2f}M | {ebitda_margin:.1f}% margin | Consolidated |",
        f"| Net Profit (12M) | ${net_profit_actual:.2f}M | ${net_profit_plan:.2f}M | {net_margin:.1f}% net margin |",
        f"| Operating Cash Flow | ${ocf_total:.2f}M | {avg_share:.1f}% avg share | Cash generation |",
        "",
        "## 2. Active Anomaly & Risk Register",
    ]

    if active_anomalies:
        for anom in active_anomalies[:5]:
            md_lines.append(
                f"- **[{anom.severity.upper()} / {anom.status}]** `{anom.period_date.isoformat()}` "
                f"**{anom.title}** ({anom.region} / {anom.product_line}) — {anom.summary}"
            )
    else:
        md_lines.append("- No open or investigating anomalies detected for the selected company.")

    if scenario is not None:
        try:
            baseline = json.loads(scenario.baseline_totals_json or "{}")
            projected = json.loads(scenario.projected_totals_json or "{}")
        except json.JSONDecodeError:
            baseline = {}
            projected = {}
        md_lines.extend(
            [
                "",
                f"## 3. Linked What-If Scenario: {scenario.name}",
                f"- **Horizon:** {scenario.horizon_months} months | **Breakeven Risk:** `{scenario.breakeven_risk_level}`",
                f"- **Levers:** Price `{scenario.price_change_pct:+.1f}%`, Marketing `{scenario.marketing_change_pct:+.1f}%`, "
                f"Cost Efficiency `{scenario.cost_efficiency_pct:+.1f}%`, Rate Shock `{scenario.rate_shock_bps:+.0f} bps`",
                "",
                "| Projected Dimension | Baseline | Scenario Projection | Delta |",
                "| :--- | ---: | ---: | ---: |",
            ]
        )
        for key, label, suffix in (
            ("revenue", "Revenue", "M"),
            ("net_profit", "Net Profit", "M"),
            ("cash_flow", "Operating Cash Flow", "M"),
            ("market_share_pct", "Market Share", "%"),
        ):
            b_val = float(baseline.get(key, 0.0))
            p_val = float(projected.get(key, 0.0))
            delta = p_val - b_val
            prefix = "$" if suffix == "M" else ""
            md_lines.append(
                f"| {label} | {prefix}{b_val:.1f}{suffix} | {prefix}{p_val:.1f}{suffix} | {delta:+.1f}{suffix} |"
            )

    md_lines.extend(["", "## 4. Macroeconomic Context (FRED)"])
    if macro_rows:
        for m in macro_rows:
            md_lines.append(
                f"- **{m.indicator_name}** (`{m.series_code}`): {m.value:.2f} {m.unit} "
                f"(as of {m.period_date.isoformat()})"
            )
    else:
        md_lines.append("- No macroeconomic records loaded.")

    md_lines.extend(
        [
            "",
            "## 5. Priority Board Recommendations",
            f"1. Prioritize triage of the {len(active_anomalies)} open/investigating risk item(s) focusing on margin protection.",
            f"2. Reinforce growth allocation in **{top_product}** across **{top_region}** to sustain revenue momentum.",
            "3. Review quarterly pricing and working-capital buffers ahead of upcoming macroeconomic rate adjustments.",
        ]
    )

    return title, executive_summary, "\n".join(md_lines)


def _format_inline_markdown(escaped_text: str) -> str:
    text = re.sub(r"`([^`]+)`", r"<code>\1</code>", escaped_text)
    text = re.sub(r"\*\*([^*]+)\*\*", r"<strong>\1</strong>", text)
    text = re.sub(r"\*([^*]+)\*", r"<em>\1</em>", text)
    return text


def _markdown_to_safe_html(markdown_text: str) -> str:
    """Convert subset of Markdown to safe, escaped HTML without raw HTML injection."""
    lines = markdown_text.splitlines()
    html_parts: list[str] = []
    in_ul = False
    in_ol = False
    in_table = False

    def close_lists() -> None:
        nonlocal in_ul, in_ol
        if in_ul:
            html_parts.append("</ul>")
            in_ul = False
        if in_ol:
            html_parts.append("</ol>")
            in_ol = False

    def close_table() -> None:
        nonlocal in_table
        if in_table:
            html_parts.append("</tbody></table>")
            in_table = False

    idx = 0
    while idx < len(lines):
        raw_line = lines[idx].strip()

        if not raw_line:
            close_lists()
            close_table()
            idx += 1
            continue

        # Markdown table detection
        if raw_line.startswith("|") and raw_line.endswith("|"):
            close_lists()
            cells = [c.strip() for c in raw_line.strip("|").split("|")]
            if not in_table:
                # Check if next line is alignment separator
                has_sep = (
                    idx + 1 < len(lines)
                    and lines[idx + 1].strip().startswith("|")
                    and set(lines[idx + 1].replace("|", "").replace("-", "").replace(":", "").strip()) == set()
                )
                html_parts.append("<table><thead><tr>")
                for cell in cells:
                    html_parts.append(f"<th>{_format_inline_markdown(html.escape(cell))}</th>")
                html_parts.append("</tr></thead><tbody>")
                in_table = True
                idx += 2 if has_sep else 1
                continue
            else:
                html_parts.append("<tr>")
                for cell in cells:
                    html_parts.append(f"<td>{_format_inline_markdown(html.escape(cell))}</td>")
                html_parts.append("</tr>")
                idx += 1
                continue

        close_table()

        if raw_line.startswith("### "):
            close_lists()
            html_parts.append(f"<h3>{_format_inline_markdown(html.escape(raw_line[4:]))}</h3>")
        elif raw_line.startswith("## "):
            close_lists()
            html_parts.append(f"<h2>{_format_inline_markdown(html.escape(raw_line[3:]))}</h2>")
        elif raw_line.startswith("# "):
            close_lists()
            html_parts.append(f"<h1>{_format_inline_markdown(html.escape(raw_line[2:]))}</h1>")
        elif raw_line in ("---", "***"):
            close_lists()
            html_parts.append("<hr />")
        elif raw_line.startswith("> "):
            close_lists()
            html_parts.append(f"<blockquote>{_format_inline_markdown(html.escape(raw_line[2:]))}</blockquote>")
        elif raw_line.startswith(("- ", "* ")):
            if in_ol:
                html_parts.append("</ol>")
                in_ol = False
            if not in_ul:
                html_parts.append("<ul>")
                in_ul = True
            html_parts.append(f"<li>{_format_inline_markdown(html.escape(raw_line[2:]))}</li>")
        elif re.match(r"^\d+\.\s+", raw_line):
            if in_ul:
                html_parts.append("</ul>")
                in_ul = False
            if not in_ol:
                html_parts.append("<ol>")
                in_ol = True
            content = re.sub(r"^\d+\.\s+", "", raw_line)
            html_parts.append(f"<li>{_format_inline_markdown(html.escape(content))}</li>")
        else:
            close_lists()
            html_parts.append(f"<p>{_format_inline_markdown(html.escape(raw_line))}</p>")

        idx += 1

    close_lists()
    close_table()
    return "\n".join(html_parts)


def render_report_html(
    report: Report,
    *,
    company: Company,
    author_name: str | None = None,
    scenario: Scenario | None = None,
    locale: SupportedLocale = "en",
) -> str:
    """Render an offline, print-styled HTML5 document ready for browser Print-to-PDF."""
    loc_title, loc_summary, loc_markdown = localize_report_fields(
        report.title,
        report.executive_summary,
        report.content_markdown,
        locale,
    )
    safe_title = html.escape(loc_title)
    safe_company = html.escape(f"{company.name} ({company.ticker})")
    safe_summary = html.escape(loc_summary)
    safe_author = html.escape(author_name or "StratOS Analytics")
    status_display = (
        _REPORT_STATUS_RU.get(report.status, report.status.upper())
        if locale == "ru"
        else report.status.upper()
    )
    safe_status = html.escape(status_display)
    safe_updated = html.escape(report.updated_at.strftime("%Y-%m-%d %H:%M UTC"))
    scenario_label = "Сценарий" if locale == "ru" else "Scenario"
    scenario_name = (
        localize_scenario_name(scenario.name, locale) if scenario is not None else ""
    )
    scenario_badge = (
        f'<span class="meta-pill">{scenario_label}: {html.escape(scenario_name)}</span>'
        if scenario is not None
        else ""
    )
    body_html = _markdown_to_safe_html(loc_markdown)

    if locale == "ru":
        html_lang = "ru"
        toolbar_label = "Отчёт для совета директоров StratOS (готов к печати)"
        print_btn_label = "Печать / Сохранить в PDF"
        eyebrow_label = "StratOS — Интеллектуальная поддержка решений"
        company_label = "Компания"
        status_label = "Статус"
        author_label = "Автор"
        updated_label = "Обновлён"
        summary_label = "Резюме для руководства"
        footer_label = "Модуль стратегической отчётности StratOS"
    else:
        html_lang = "en"
        toolbar_label = "StratOS Print-Ready Board Report"
        print_btn_label = "Print / Save as PDF"
        eyebrow_label = "StratOS Executive Decision Intelligence"
        company_label = "Company"
        status_label = "Status"
        author_label = "Author"
        updated_label = "Updated"
        summary_label = "Executive Summary"
        footer_label = "StratOS Strategic Reporting Engine"

    return f"""<!DOCTYPE html>
<html lang="{html_lang}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>{safe_title} — StratOS</title>
  <style>
    :root {{
      --ink: #0f172a;
      --muted: #475569;
      --border: #cbd5e1;
      --surface: #f8fafc;
      --accent: #1d4ed8;
    }}
    * {{ box-sizing: border-box; }}
    body {{
      margin: 0;
      padding: 32px 24px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: var(--ink);
      background: #f1f5f9;
      line-height: 1.6;
    }}
    .page {{
      max-width: 860px;
      margin: 0 auto;
      background: #ffffff;
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 40px 44px;
      box-shadow: 0 8px 28px rgba(15, 23, 42, 0.06);
    }}
    .toolbar {{
      max-width: 860px;
      margin: 0 auto 16px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
    }}
    .print-btn {{
      background: var(--accent);
      color: #ffffff;
      border: none;
      border-radius: 6px;
      padding: 9px 16px;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
    }}
    .header {{
      border-bottom: 2px solid var(--accent);
      padding-bottom: 18px;
      margin-bottom: 24px;
    }}
    .eyebrow {{
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--accent);
      margin-bottom: 6px;
    }}
    .doc-title {{
      margin: 0 0 12px;
      font-size: 26px;
      line-height: 1.25;
    }}
    .meta-row {{
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      font-size: 12px;
      color: var(--muted);
    }}
    .meta-pill {{
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 999px;
      padding: 3px 10px;
    }}
    .summary-box {{
      background: var(--surface);
      border-left: 4px solid var(--accent);
      padding: 14px 18px;
      margin-bottom: 24px;
      border-radius: 0 6px 6px 0;
    }}
    .summary-label {{
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      font-weight: 700;
      color: var(--muted);
      margin-bottom: 4px;
    }}
    h1 {{ font-size: 22px; margin-top: 24px; }}
    h2 {{ font-size: 18px; margin-top: 22px; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px; }}
    h3 {{ font-size: 15px; margin-top: 18px; }}
    p {{ margin: 10px 0; }}
    ul, ol {{ margin: 10px 0 14px 20px; padding: 0; }}
    li {{ margin: 5px 0; }}
    code {{
      background: #e2e8f0;
      padding: 1px 5px;
      border-radius: 4px;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 0.9em;
    }}
    blockquote {{
      margin: 14px 0;
      padding: 10px 16px;
      border-left: 3px solid var(--border);
      color: var(--muted);
      background: var(--surface);
    }}
    table {{
      width: 100%;
      border-collapse: collapse;
      margin: 16px 0;
      font-size: 13px;
    }}
    th, td {{
      border: 1px solid var(--border);
      padding: 8px 10px;
      text-align: left;
    }}
    th {{
      background: var(--surface);
      font-weight: 600;
    }}
    .footer {{
      margin-top: 32px;
      padding-top: 12px;
      border-top: 1px solid var(--border);
      font-size: 11px;
      color: var(--muted);
      display: flex;
      justify-content: space-between;
    }}
    @media print {{
      @page {{ margin: 16mm; }}
      body {{ background: #ffffff; padding: 0; }}
      .no-print {{ display: none !important; }}
      .page {{ border: none; box-shadow: none; padding: 0; max-width: none; }}
    }}
  </style>
</head>
<body>
  <div class="toolbar no-print">
    <span style="font-size: 13px; color: #475569;">{toolbar_label}</span>
    <button type="button" class="print-btn" onclick="window.print()">{print_btn_label}</button>
  </div>
  <article class="page">
    <header class="header">
      <div class="eyebrow">{eyebrow_label}</div>
      <h1 class="doc-title">{safe_title}</h1>
      <div class="meta-row">
        <span class="meta-pill">{company_label}: {safe_company}</span>
        <span class="meta-pill">{status_label}: {safe_status}</span>
        <span class="meta-pill">{author_label}: {safe_author}</span>
        <span class="meta-pill">{updated_label}: {safe_updated}</span>
        {scenario_badge}
      </div>
    </header>
    <section class="summary-box">
      <div class="summary-label">{summary_label}</div>
      <div>{safe_summary}</div>
    </section>
    <main>
      {body_html}
    </main>
    <footer class="footer">
      <span>{footer_label}</span>
      <span>{safe_company} • {safe_updated}</span>
    </footer>
  </article>
</body>
</html>
"""
