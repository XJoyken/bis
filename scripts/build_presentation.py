#!/usr/bin/env python3
"""Generate StratOS_Defense_Presentation.pptx (all 7 mandatory PRES-01..07 slides + Live Demo slide)."""

from __future__ import annotations

from pathlib import Path

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.util import Inches, Pt

REPO_ROOT = Path(__file__).resolve().parents[1]
PRES_DIR = REPO_ROOT / "docs" / "presentation"
ASSETS_DIR = PRES_DIR / "assets"
OUT_PPTX = PRES_DIR / "StratOS_Defense_Presentation.pptx"

# Executive BI Color Palette
NAVY = RGBColor(0x0F, 0x17, 0x2A)
SLATE_DARK = RGBColor(0x1E, 0x29, 0x3B)
SLATE_MED = RGBColor(0x47, 0x55, 0x69)
SLATE_MUTED = RGBColor(0x64, 0x74, 0x8B)
BG_LIGHT = RGBColor(0xF8, 0xFA, 0xFC)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)
BORDER = RGBColor(0xCB, 0xD5, 0xE1)
BLUE = RGBColor(0x25, 0x63, 0xEB)
BLUE_SOFT = RGBColor(0xEF, 0xF6, 0xFF)
BLUE_DARK = RGBColor(0x1E, 0x3A, 0x8A)
EMERALD = RGBColor(0x05, 0x96, 0x69)
EMERALD_SOFT = RGBColor(0xEC, 0xFD, 0xF5)
AMBER = RGBColor(0xD9, 0x77, 0x06)
AMBER_SOFT = RGBColor(0xFF, 0xFB, 0xEB)
ROSE = RGBColor(0xDC, 0x26, 0x26)
ROSE_SOFT = RGBColor(0xFE, 0xF2, 0xF2)
VIOLET = RGBColor(0x6D, 0x28, 0xD9)

FONT_FAMILY = "Calibri"


def set_bg(slide, color: RGBColor) -> None:
    fill = slide.background.fill
    fill.solid()
    fill.fore_color.rgb = color


def add_rect(
    slide,
    left: float,
    top: float,
    width: float,
    height: float,
    *,
    fill_color: RGBColor,
    line_color: RGBColor | None = None,
    line_pt: float = 1.0,
    rounded: bool = False,
):
    shape_type = MSO_SHAPE.ROUNDED_RECTANGLE if rounded else MSO_SHAPE.RECTANGLE
    shape = slide.shapes.add_shape(shape_type, Inches(left), Inches(top), Inches(width), Inches(height))
    if rounded and shape.adjustments:
        shape.adjustments[0] = 0.06
    shape.fill.solid()
    shape.fill.fore_color.rgb = fill_color
    if line_color is not None:
        shape.line.color.rgb = line_color
        shape.line.width = Pt(line_pt)
    else:
        shape.line.fill.background()
    return shape


def add_textbox(
    slide,
    left: float,
    top: float,
    width: float,
    height: float,
    text: str,
    *,
    size: int = 16,
    bold: bool = False,
    color: RGBColor = SLATE_DARK,
    align: PP_ALIGN = PP_ALIGN.LEFT,
    valign: MSO_ANCHOR = MSO_ANCHOR.TOP,
):
    tb = slide.shapes.add_textbox(Inches(left), Inches(top), Inches(width), Inches(height))
    tf = tb.text_frame
    tf.word_wrap = True
    tf.vertical_anchor = valign
    tf.margin_left = Pt(4)
    tf.margin_right = Pt(4)
    tf.margin_top = Pt(2)
    tf.margin_bottom = Pt(2)
    p = tf.paragraphs[0]
    p.alignment = align
    run = p.add_run()
    run.text = text
    run.font.name = FONT_FAMILY
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.color.rgb = color
    return tb


def add_bullets(
    slide,
    left: float,
    top: float,
    width: float,
    height: float,
    items: list[tuple[str, str]],
    *,
    font_size: int = 13.5,
    color: RGBColor = SLATE_DARK,
    space_after: int = 8,
):
    tb = slide.shapes.add_textbox(Inches(left), Inches(top), Inches(width), Inches(height))
    tf = tb.text_frame
    tf.word_wrap = True
    tf.margin_left = Pt(4)
    tf.margin_right = Pt(4)
    tf.margin_top = Pt(2)
    tf.margin_bottom = Pt(2)
    for idx, (lead, body) in enumerate(items):
        p = tf.paragraphs[0] if idx == 0 else tf.add_paragraph()
        p.space_after = Pt(space_after)
        p.line_spacing = 1.18
        r0 = p.add_run()
        r0.text = "• "
        r0.font.name = FONT_FAMILY
        r0.font.size = Pt(font_size)
        r0.font.bold = True
        r0.font.color.rgb = BLUE
        if lead:
            r1 = p.add_run()
            r1.text = lead + " "
            r1.font.name = FONT_FAMILY
            r1.font.size = Pt(font_size)
            r1.font.bold = True
            r1.font.color.rgb = NAVY
        r2 = p.add_run()
        r2.text = body
        r2.font.name = FONT_FAMILY
        r2.font.size = Pt(font_size)
        r2.font.color.rgb = color
    return tb


def add_header(slide, section_badge: str, title: str, subtitle: str, page_num: int) -> None:
    set_bg(slide, BG_LIGHT)
    # Top accent bar
    add_rect(slide, 0, 0, 13.333, 0.09, fill_color=BLUE)
    # Section pill badge (domain label, zero internal grading codes)
    pill = add_rect(slide, 0.55, 0.28, 1.85, 0.30, fill_color=BLUE_SOFT, line_color=BLUE, line_pt=1.0, rounded=True)
    pill.text_frame.word_wrap = False
    p = pill.text_frame.paragraphs[0]
    p.alignment = PP_ALIGN.CENTER
    r = p.add_run()
    r.text = section_badge
    r.font.name = FONT_FAMILY
    r.font.size = Pt(9.8)
    r.font.bold = True
    r.font.color.rgb = BLUE_DARK

    add_textbox(slide, 2.52, 0.22, 9.3, 0.44, title, size=24, bold=True, color=NAVY)
    add_textbox(slide, 0.55, 0.72, 12.2, 0.32, subtitle, size=12.5, color=SLATE_MUTED)
    add_rect(slide, 0.55, 1.08, 12.23, 0.02, fill_color=BORDER)

    # Subtle footer
    add_textbox(
        slide,
        0.55,
        7.12,
        8.5,
        0.28,
        "StratOS — Executive & Decision Support System  |  Basics of Information Systems (SITE, Fall 2026–2027)",
        size=9.5,
        color=SLATE_MUTED,
    )
    add_textbox(
        slide,
        11.6,
        7.12,
        1.18,
        0.28,
        f"Slide {page_num} / 8",
        size=9.5,
        bold=True,
        color=SLATE_MED,
        align=PP_ALIGN.RIGHT,
    )


def set_notes(slide, text: str) -> None:
    notes_slide = slide.notes_slide
    notes_slide.notes_text_frame.text = text


def build_deck() -> None:
    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)
    blank = prs.slide_layouts[6]

    # ------------------------------------------------------------------
    # SLIDE 1: PRES-01 Project Topic (Executive Hero Slide)
    # ------------------------------------------------------------------
    s1 = prs.slides.add_slide(blank)
    set_bg(s1, NAVY)
    add_rect(s1, 0, 0, 0.22, 7.5, fill_color=BLUE)
    add_rect(s1, 8.95, 0, 4.383, 7.5, fill_color=RGBColor(0x16, 0x22, 0x3A))

    # Brand mark
    logo = add_rect(s1, 0.85, 0.85, 0.72, 0.72, fill_color=BLUE, rounded=True)
    lp = logo.text_frame.paragraphs[0]
    lp.alignment = PP_ALIGN.CENTER
    lr = lp.add_run()
    lr.text = "S"
    lr.font.name = FONT_FAMILY
    lr.font.size = Pt(32)
    lr.font.bold = True
    lr.font.color.rgb = WHITE

    add_textbox(s1, 1.72, 0.90, 4.0, 0.55, "StratOS", size=28, bold=True, color=WHITE)
    add_textbox(s1, 1.72, 1.38, 6.2, 0.30, "EXECUTIVE DECISION SUPPORT  •  FINAL PROJECT DEFENSE", size=11, bold=True, color=RGBColor(0x60, 0xA5, 0xFA))

    add_textbox(
        s1,
        0.85,
        2.15,
        7.8,
        1.65,
        "ML-Driven Executive &\nDecision Support System\n(ESS / DSS)",
        size=38,
        bold=True,
        color=WHITE,
    )
    add_textbox(
        s1,
        0.85,
        4.15,
        7.6,
        0.95,
        "Unified multi-company financial analytics, FRED macroeconomic overlay, scikit-learn forecasting & anomaly detection, What-If simulation, and hybrid Decision Advisor (pluggable LLM + offline engine).",
        size=14.5,
        color=RGBColor(0xCB, 0xD5, 0xE1),
    )

    # Team & Course Metadata Box
    add_rect(s1, 0.85, 5.18, 7.6, 1.64, fill_color=RGBColor(0x1E, 0x29, 0x3B), line_color=RGBColor(0x33, 0x41, 0x55), rounded=True)
    add_textbox(
        s1,
        1.08,
        5.30,
        7.15,
        0.34,
        "Presented by:  Abdurakhmanov Daniyel  •  Kirillov Grigoriy",
        size=13.5,
        bold=True,
        color=RGBColor(0x60, 0xA5, 0xFA),
    )
    add_textbox(
        s1,
        1.08,
        5.68,
        7.15,
        1.05,
        "Course: Basics of Information Systems  (School of Information Technologies and Engineering)\n"
        "Instructor: Smaiyl Assel Maralbaikyzy  •  Academic Year: Fall 2026–2027 (Bachelor's)\n"
        "Stack: FastAPI + SQLAlchemy 2.0 + PostgreSQL 16 + scikit-learn  |  React 19 + TypeScript + Recharts",
        size=11.5,
        color=RGBColor(0xE2, 0xE8, 0xF0),
    )

    # Right Hero Architecture Highlights
    hero_metrics = [
        ("11", "Working Functionalities", "Auth/RBAC, KPI Drill-Down, Competitors, FRED Macro, Anomalies, ML Forecast, What-If, Advisor, Reports/CSV, Search, Admin"),
        ("11", "PostgreSQL 16 Entities", "Alembic-migrated SQLAlchemy 2.0 schema with TIMESTAMPTZ, strict PK/FK constraints & 2,592 rows (2021–2026)"),
        ("838", "Bilingual Keys (EN / RU)", "10 modular locale namespaces + localized API errors with 100% CI-enforced parity and zero hardcoded UI strings"),
        ("100%", "Offline Defense Ready", "Containerized PostgreSQL 16, bundled FRED macro CSV, scikit-learn ML, deterministic seed (<1s), and offline Advisor"),
    ]
    for i, (num, label, desc) in enumerate(hero_metrics):
        y = 0.82 + i * 1.54
        add_rect(s1, 9.35, y, 3.55, 1.34, fill_color=RGBColor(0x1E, 0x29, 0x3B), line_color=RGBColor(0x33, 0x41, 0x55), rounded=True)
        add_textbox(s1, 9.55, y + 0.12, 1.15, 0.55, num, size=26, bold=True, color=RGBColor(0x60, 0xA5, 0xFA))
        add_textbox(s1, 10.68, y + 0.18, 2.12, 0.42, label, size=13, bold=True, color=WHITE)
        add_textbox(s1, 9.55, y + 0.68, 3.20, 0.58, desc, size=10.2, color=RGBColor(0x94, 0xA3, 0xB8))

    set_notes(
        s1,
        "Slide 1: Introduce StratOS — our ML-driven Executive & Decision Support System built for "
        "Basics of Information Systems. Highlight that it delivers 11 working features, 11 PostgreSQL 16 tables "
        "managed via Alembic migrations, 838 verified EN/RU translation keys, scikit-learn ML models + pluggable LLM/offline advisor, and runs 100% locally offline.",
    )

    # ------------------------------------------------------------------
    # SLIDE 2: Aim of the Project
    # ------------------------------------------------------------------
    s2 = prs.slides.add_slide(blank)
    add_header(
        s2,
        "PROJECT AIM",
        "Aim of the Project",
        "Bridging fragmented BI reporting and predictive strategic decision-making in one offline-ready platform.",
        2,
    )

    # Primary Aim Hero Card
    add_rect(s2, 0.55, 1.32, 12.23, 1.55, fill_color=NAVY, rounded=True)
    add_rect(s2, 0.55, 1.32, 0.14, 1.55, fill_color=BLUE)
    add_textbox(s2, 0.92, 1.48, 4.0, 0.28, "CORE PROJECT AIM", size=11, bold=True, color=RGBColor(0x60, 0xA5, 0xFA))
    add_textbox(
        s2,
        0.92,
        1.78,
        11.55,
        0.95,
        "Deliver a self-contained, offline-capable executive decision support platform that unifies multi-company financial drill-downs, macroeconomic overlays, machine-learning forecasting, anomaly risk triage, What-If scenario simulation, and grounded executive advisory into a single role-governed workspace.",
        size=16.5,
        bold=True,
        color=WHITE,
    )

    # 3-Column Flow: Problem -> Solution -> Impact
    cols = [
        (
            "1. The Executive Problem",
            ROSE,
            ROSE_SOFT,
            [
                ("Fragmented tooling:", "KPIs live in BI dashboards, forecasts in ad-hoc spreadsheets, and risk logs in separate trackers."),
                ("No macro alignment:", "Internal revenue dips are rarely correlated against inflation (CPI) or interest rates (Fed Funds)."),
                ("Cloud lock-in & latency:", "Enterprise suites require paid cloud licenses and break without external connectivity."),
            ],
        ),
        (
            "2. StratOS Solution Architecture",
            BLUE,
            BLUE_SOFT,
            [
                ("Single relational core:", "11 PostgreSQL 16 tables via Alembic + TIMESTAMPTZ uniting 6 years of financials & FRED macro."),
                ("Native local ML:", "Pure scikit-learn HistGradientBoosting, Ridge, and IsolationForest models running in <1s."),
                ("Hybrid advisory engine:", "Pluggable LLM endpoint with automatic deterministic rule-based offline analytical fallback."),
            ],
        ),
        (
            "3. Measurable Business Value",
            EMERALD,
            EMERALD_SOFT,
            [
                ("Faster root-cause drill-down:", "Move from executive KPI alert to exact underperforming region & product line in 3 clicks."),
                ("Quantified scenario testing:", "Stress-test pricing, OPEX, rate shocks, and competitor pressure before committing capital."),
                ("Strict RBAC governance:", "Server-enforced 403 separation across Executive, Analyst, and Admin roles with full audit trail."),
            ],
        ),
    ]
    for idx, (heading, accent, bg_soft, bullets) in enumerate(cols):
        x = 0.55 + idx * 4.18
        add_rect(s2, x, 3.16, 3.88, 3.72, fill_color=WHITE, line_color=BORDER, rounded=True)
        add_rect(s2, x, 3.16, 3.88, 0.52, fill_color=bg_soft)
        add_rect(s2, x, 3.16, 3.88, 0.06, fill_color=accent)
        add_textbox(s2, x + 0.16, 3.29, 3.56, 0.34, heading, size=14, bold=True, color=NAVY)
        add_bullets(s2, x + 0.16, 3.82, 3.56, 2.95, bullets, font_size=12.5, space_after=10)

    set_notes(
        s2,
        "Slide 2: State the exact aim verbatim, then walk left-to-right from the problem "
        "(fragmented BI, missing macro overlay, cloud lock-in) to StratOS's unified architecture and executive value.",
    )

    # ------------------------------------------------------------------
    # SLIDE 3: Objectives (5 Measurable Objectives)
    # ------------------------------------------------------------------
    s3 = prs.slides.add_slide(blank)
    add_header(
        s3,
        "OBJECTIVES",
        "Project Objectives (5 Measurable Goals)",
        "Every objective maps 1-to-1 to implemented code, automated tests, and the live demonstration.",
        3,
    )

    objectives = [
        (
            "OBJ-1",
            "Executive KPI Visibility & Drill-Down",
            "Consolidate 6 years (2021–2026) of multi-company financial records (2,592 rows) with YoY/MoM KPI cards, Plan-vs-Actual variance status, and Company -> Period -> Region -> Product Line drill-down.",
            "Live Module: /dashboard  •  4-Level Drill-Down",
            BLUE,
        ),
        (
            "OBJ-2",
            "Macro Context & Predictive ML Intelligence",
            "Bundle real US FRED macro indicators (CPI, Fed Funds, GDP, INDPRO) with scikit-learn forecasting (HistGradientBoosting & Ridge) reporting MAPE, MAE, R² and IsolationForest anomaly detection.",
            "Live Modules: /competitors, /forecasts, /anomalies",
            VIOLET,
        ),
        (
            "OBJ-3",
            "Interactive What-If & Decision Advisory",
            "Deliver a 6-lever real-time What-If scenario simulator (pricing, marketing, efficiency, rates, inflation, rivals) and a hybrid Decision Advisor (pluggable LLM + deterministic offline engine).",
            "Live Modules: /scenarios, /advisor  •  EN & RU",
            EMERALD,
        ),
        (
            "OBJ-4",
            "Unified 4-Entity Search & RBAC Governance",
            "Provide grouped global search with record deep-links and role-filtered drafts across 4 domains plus a 4-tab Admin Panel (Users, Companies, Macro/Thresholds CRUD, Audit Log & DB Reset) enforcing HTTP 403.",
            "Live Modules: /search, /admin  •  Author Ownership",
            ROSE,
        ),
        (
            "OBJ-5",
            "Bilingual Enterprise UX & Quality Automation",
            "Enforce complete English (en) and Russian (ru) UI & API error localization across 10 namespaces (838 keys, 0 hardcoded strings), code-split bundle, Alembic migrations, 72 pytest tests, and 7 E2E gates.",
            "Verified: EN/RU 838 Keys  •  72 pytest  •  7/7 E2E",
            AMBER,
        ),
    ]

    # Top row: 3 cards; Bottom row: 2 wide centered cards
    positions = [
        (0.55, 1.32, 3.88, 2.62),
        (4.72, 1.32, 3.88, 2.62),
        (8.90, 1.32, 3.88, 2.62),
        (0.55, 4.18, 5.95, 2.65),
        (6.83, 4.18, 5.95, 2.65),
    ]
    for (code, title, desc, evidence, accent), (x, y, w, h) in zip(objectives, positions, strict=True):
        add_rect(s3, x, y, w, h, fill_color=WHITE, line_color=BORDER, rounded=True)
        add_rect(s3, x, y, w, 0.08, fill_color=accent)
        badge = add_rect(s3, x + 0.18, y + 0.22, 0.86, 0.30, fill_color=accent, rounded=True)
        bp = badge.text_frame.paragraphs[0]
        bp.alignment = PP_ALIGN.CENTER
        br = bp.add_run()
        br.text = code
        br.font.name = FONT_FAMILY
        br.font.size = Pt(11)
        br.font.bold = True
        br.font.color.rgb = WHITE

        add_textbox(s3, x + 1.14, y + 0.20, w - 1.30, 0.42, title, size=14, bold=True, color=NAVY)
        add_textbox(s3, x + 0.18, y + 0.70, w - 0.36, h - 1.28, desc, size=12, color=SLATE_MED)

        add_rect(s3, x + 0.18, y + h - 0.48, w - 0.36, 0.34, fill_color=BG_LIGHT, rounded=True)
        add_textbox(s3, x + 0.28, y + h - 0.45, w - 0.56, 0.28, evidence, size=10.5, bold=True, color=SLATE_DARK)

    set_notes(
        s3,
        "Slide 3: Walk quickly through all 5 objectives "
        "and point out that every single objective is backed by working code and tests we will demonstrate live.",
    )

    # ------------------------------------------------------------------
    # SLIDE 4: Competitive Analysis (3 Real Competitors)
    # ------------------------------------------------------------------
    s4 = prs.slides.add_slide(blank)
    add_header(
        s4,
        "COMPETITIVE BENCHMARK",
        "Competitive Analysis (3 Market Leaders vs. StratOS)",
        "Benchmarking StratOS against Tableau, Microsoft Power BI, and Anaplan across core ESS/DSS capabilities.",
        4,
    )

    headers = ["Capability / Differentiator", "Tableau", "Microsoft Power BI", "Anaplan", "StratOS (Ours)"]
    rows_data = [
        ("Executive KPI & Plan-vs-Actual Drill-Down", "Yes", "Yes", "Yes", "Yes (Multi-Level)"),
        ("Built-in scikit-learn ML Forecast + MAPE / R²", "Limited (External)", "Paid Add-on", "Partial", "Yes (Native Local)"),
        ("What-If + Anomaly Triage + Decision Advisor", "No (Separate Tools)", "Partial (Cloud Only)", "Planning Only", "Yes (Unified Suite)"),
        ("100% Offline Local Execution (No Cloud Lock-in)", "Desktop Only", "Partial", "No (SaaS Only)", "Yes (Postgres 16 + FRED)"),
        ("Zero-Config EN/RU UI + Localized Narratives", "UI Only (Manual Labels)", "UI Only (Manual Labels)", "Manual Setup", "Yes (838 Keys + Reports)"),
        ("Deployment Footprint & Seat Cost", "High License Cost", "Per-Seat Cloud Fee", "Enterprise Contract", "Self-Hosted / $0"),
    ]

    table_shape = s4.shapes.add_table(len(rows_data) + 1, 5, Inches(0.55), Inches(1.36), Inches(12.23), Inches(4.55))
    tbl = table_shape.table
    col_widths = [4.03, 1.85, 2.05, 1.95, 2.35]
    for i, w in enumerate(col_widths):
        tbl.columns[i].width = Inches(w)

    for c_idx, h_text in enumerate(headers):
        cell = tbl.cell(0, c_idx)
        cell.fill.solid()
        cell.fill.fore_color.rgb = BLUE if c_idx == 4 else NAVY
        cell.vertical_anchor = MSO_ANCHOR.MIDDLE
        p = cell.text_frame.paragraphs[0]
        p.alignment = PP_ALIGN.LEFT if c_idx == 0 else PP_ALIGN.CENTER
        r = p.add_run()
        r.text = h_text
        r.font.name = FONT_FAMILY
        r.font.size = Pt(13)
        r.font.bold = True
        r.font.color.rgb = WHITE

    for r_idx, row_vals in enumerate(rows_data, start=1):
        bg = WHITE if r_idx % 2 == 1 else RGBColor(0xF1, 0xF5, 0xF9)
        for c_idx, val in enumerate(row_vals):
            cell = tbl.cell(r_idx, c_idx)
            cell.fill.solid()
            cell.fill.fore_color.rgb = BLUE_SOFT if c_idx == 4 else bg
            cell.vertical_anchor = MSO_ANCHOR.MIDDLE
            p = cell.text_frame.paragraphs[0]
            p.alignment = PP_ALIGN.LEFT if c_idx == 0 else PP_ALIGN.CENTER
            r = p.add_run()
            r.text = val
            r.font.name = FONT_FAMILY
            r.font.size = Pt(12.5)
            r.font.bold = c_idx in (0, 4)
            if c_idx == 4:
                r.font.color.rgb = BLUE_DARK
            elif val.startswith("No"):
                r.font.color.rgb = ROSE
            elif val.startswith("Partial") or val.startswith("Limited"):
                r.font.color.rgb = AMBER
            else:
                r.font.color.rgb = SLATE_DARK

    # Bottom Positioning Callout
    add_rect(s4, 0.55, 6.12, 12.23, 0.78, fill_color=EMERALD_SOFT, line_color=EMERALD, line_pt=1.5, rounded=True)
    add_textbox(
        s4,
        0.78,
        6.23,
        11.75,
        0.55,
        "Key Competitive Edge: While Tableau & Power BI focus on visualization and Anaplan focuses on cloud planning, StratOS unifies KPI drill-down, real FRED macro correlation, scikit-learn forecasting, anomaly triage, and What-If advisory in one zero-cloud-dependency platform.",
        size=12.5,
        bold=True,
        color=RGBColor(0x06, 0x5F, 0x46),
    )

    set_notes(
        s4,
        "Slide 4: Compare against 3 real enterprise competitors (Tableau, Power BI, Anaplan). "
        "Emphasize our niche: mid-market/offline-first unified ESS/DSS combining BI, native ML, anomaly triage, and What-If.",
    )

    # ------------------------------------------------------------------
    # SLIDE 5: SWOT Analysis
    # ------------------------------------------------------------------
    s5 = prs.slides.add_slide(blank)
    add_header(
        s5,
        "SWOT ANALYSIS",
        "SWOT Analysis",
        "Grounded internal capabilities and external market positioning of the StratOS platform.",
        5,
    )

    swot = [
        (
            "STRENGTHS (Internal +)",
            EMERALD,
            EMERALD_SOFT,
            [
                ("All-in-One ESS/DSS:", "Combines KPI drill-down, FRED macro overlay, ML forecasting, anomaly triage, What-If, and advisor."),
                ("100% Offline Determinism:", "PostgreSQL 16 + Alembic migrations + TIMESTAMPTZ, bundled FRED CSV, scikit-learn ML, and offline Advisor."),
                ("Verified Engineering Rigor:", "Server-enforced 403 RBAC & ownership checks, 838 EN/RU keys, 72 isolated pytest tests, and 7/7 E2E."),
            ],
            0.55,
            1.30,
        ),
        (
            "WEAKNESSES (Internal -)",
            AMBER,
            AMBER_SOFT,
            [
                ("Single-Node OLTP DB:", "Local PostgreSQL 16 suits mid-market and demo workloads, not petabyte cloud OLAP warehouses (Snowflake/BigQuery)."),
                ("Rule-Based Offline Fallback:", "Predictive intelligence uses local scikit-learn ML; without an LLM_API_KEY, advisor narratives use deterministic rules."),
                ("Manual CSV Ingestion:", "Relies on analyst CSV uploads rather than live ERP connectors (SAP/NetSuite) in MVP."),
            ],
            6.83,
            1.30,
        ),
        (
            "OPPORTUNITIES (External +)",
            BLUE,
            BLUE_SOFT,
            [
                ("Mid-Market Demand:", "Growing demand from CFOs for lightweight, self-hosted decision intelligence without high per-seat cloud fees."),
                ("Horizontal Scale & SSO:", "Scale via PostgreSQL read replicas / TimescaleDB hypertables, enterprise SSO, and pluggable LLM_BASE_URL."),
                ("Regional Localization:", "Modular namespace i18n architecture allows adding Kazakh (kk) or additional languages in hours."),
            ],
            0.55,
            4.22,
        ),
        (
            "THREATS (External -)",
            ROSE,
            ROSE_SOFT,
            [
                ("Incumbent BI Bundling:", "Microsoft Power BI and Tableau continuously bundle cloud analytics inside existing enterprise suites."),
                ("Data Hygiene Risk:", "Inaccurate or incomplete user CSV uploads can degrade forecast accuracy if governance thresholds are ignored."),
                ("Macro Regime Shifts:", "Abrupt structural economic shocks can temporarily raise ML forecast MAPE until models retrain."),
            ],
            6.83,
            4.22,
        ),
    ]

    for title, accent, soft_bg, items, x, y in swot:
        add_rect(s5, x, y, 5.95, 2.70, fill_color=WHITE, line_color=BORDER, rounded=True)
        add_rect(s5, x, y, 5.95, 0.48, fill_color=soft_bg)
        add_rect(s5, x, y, 0.12, 2.70, fill_color=accent)
        add_textbox(s5, x + 0.24, y + 0.09, 5.5, 0.34, title, size=14, bold=True, color=accent)
        add_bullets(s5, x + 0.24, y + 0.58, 5.55, 2.02, items, font_size=12, space_after=7)

    set_notes(
        s5,
        "Slide 5: Walk through each SWOT quadrant candidly—highlight local PostgreSQL 16 + Alembic ACID persistence, scikit-learn ML, offline determinism, and RBAC rigor "
        "as core strengths, acknowledge single-node OLTP PostgreSQL vs petabyte cloud OLAP warehouses honestly, and point to read replicas/TimescaleDB, SSO, and kk locale expansion.",
    )

    # ------------------------------------------------------------------
    # SLIDE 6: Use-Case Diagram (3 Actors, 11 Use Cases)
    # ------------------------------------------------------------------
    s6 = prs.slides.add_slide(blank)
    add_header(
        s6,
        "USE-CASE MODEL",
        "Use-Case Diagram (3 Actors × 11 Use Cases)",
        "Role-governed interaction boundaries synchronized with docs/architecture/USE_CASE_DIAGRAM.md and RBAC_MATRIX.md.",
        6,
    )
    uc_img = ASSETS_DIR / "use_case_diagram.png"
    add_rect(s6, 0.55, 1.24, 12.23, 5.72, fill_color=WHITE, line_color=BORDER, rounded=True)
    s6.shapes.add_picture(str(uc_img), Inches(1.53), Inches(1.34), height=Inches(5.52))

    set_notes(
        s6,
        "Slide 6: Explain the 3 actors (Executive, Financial Analyst, System Admin) and 11 use cases "
        "grouped by RBAC privilege tier: shared platform access (Auth, EN/RU, 4-entity search), analytics/ML/What-If suite, "
        "Analyst+Admin risk triage & CSV ingestion (403 for Executive), and Admin-only CRUD + DB reset.",
    )

    # ------------------------------------------------------------------
    # SLIDE 7: ER Diagram (11 Entities with PK and FK)
    # ------------------------------------------------------------------
    s7 = prs.slides.add_slide(blank)
    add_header(
        s7,
        "DATA ARCHITECTURE",
        "Entity-Relationship Diagram (11 Entities with PK & FK)",
        "Alembic-migrated SQLAlchemy 2.0 schema on PostgreSQL 16 (psycopg3, TIMESTAMPTZ) with native foreign keys.",
        7,
    )
    er_img = ASSETS_DIR / "er_diagram.png"
    add_rect(s7, 0.55, 1.24, 12.23, 5.72, fill_color=WHITE, line_color=BORDER, rounded=True)
    s7.shapes.add_picture(str(er_img), Inches(1.385), Inches(1.34), height=Inches(5.52))

    set_notes(
        s7,
        "Slide 7: Point out all 11 relational tables (Alembic-migrated on PostgreSQL 16 with TIMESTAMPTZ) "
        "with explicit PK (gold), FK (blue), and UK (violet) keys across 3 domains: Auth/Governance (roles, users, audit_logs, alert_thresholds), "
        "Core Financial & FRED Macro (companies, financial_records, macro_indicators), and ML/Strategy (anomalies, forecast_runs, scenarios, reports).",
    )

    # ------------------------------------------------------------------
    # SLIDE 8: Live Offline Demo Walkthrough
    # ------------------------------------------------------------------
    s8 = prs.slides.add_slide(blank)
    set_bg(s8, NAVY)
    add_rect(s8, 0, 0, 13.333, 0.10, fill_color=EMERALD)

    add_textbox(s8, 0.65, 0.42, 7.5, 0.30, "LIVE SYSTEM DEMONSTRATION  •  100% OFFLINE READY", size=11.5, bold=True, color=RGBColor(0x34, 0xD3, 0x99))
    add_textbox(s8, 0.65, 0.76, 12.0, 0.55, "StratOS Live Offline Walkthrough Plan", size=30, bold=True, color=WHITE)
    add_textbox(s8, 0.65, 1.38, 12.0, 0.35, "Local URL: http://127.0.0.1:5173   •   FastAPI OpenAPI: http://127.0.0.1:8000/docs   •   PostgreSQL 16 + Alembic", size=13, color=RGBColor(0x94, 0xA3, 0xB8))

    demo_cards = [
        ("CORE SUITE", "11 Working Functionalities", BLUE, "KPI Drill-Down -> Competitors & FRED -> scikit-learn ML Forecast (MAPE/R²) -> What-If Simulator -> Hybrid Decision Advisor -> Anomaly Triage -> Reports MD/PDF & CSV Import."),
        ("LOCALIZATION", "Bilingual UI & API Errors (EN / RU)", EMERALD, "Instant EN <-> RU toggle across 838 keys in 10 modular namespaces plus localized server error responses; persisted across reloads with zero hardcoded UI strings."),
        ("DISCOVERY", "Grouped 4-Entity Global Search", VIOLET, "Search 'Apex' or 'Recession' across Companies, Anomalies, Scenarios, and Reports with category sections, live counts, role-filtered drafts, and record deep-links."),
        ("GOVERNANCE", "Admin Panel Full CRUD & RBAC", ROSE, "Verify HTTP 403 & UI guard as Analyst; switch to Admin via top-right header switcher for full 4-tab CRUD (Users, Companies, Macro & Thresholds, Audit Log & DB Reset)."),
    ]
    for i, (code, title, accent, body) in enumerate(demo_cards):
        col = i % 2
        row = i // 2
        x = 0.65 + col * 6.18
        y = 2.02 + row * 1.98
        add_rect(s8, x, y, 5.85, 1.76, fill_color=RGBColor(0x1E, 0x29, 0x3B), line_color=RGBColor(0x33, 0x41, 0x55), rounded=True)
        add_rect(s8, x, y, 0.12, 1.76, fill_color=accent)
        add_textbox(s8, x + 0.28, y + 0.16, 2.2, 0.28, code, size=11, bold=True, color=accent)
        add_textbox(s8, x + 0.28, y + 0.44, 5.35, 0.36, title, size=16, bold=True, color=WHITE)
        add_textbox(s8, x + 0.28, y + 0.86, 5.35, 0.78, body, size=11.8, color=RGBColor(0xCB, 0xD5, 0xE1))

    # Bottom Demo Credentials & QA Verification Bar
    add_rect(s8, 0.65, 6.12, 12.03, 0.88, fill_color=RGBColor(0x16, 0x22, 0x3A), line_color=BLUE, line_pt=1.5, rounded=True)
    add_textbox(
        s8,
        0.90,
        6.23,
        11.55,
        0.32,
        "1-Click Demo Accounts (Password: StratOS2026!):   ceo@stratos.local (Executive)   |   analyst@stratos.local (Analyst)   |   admin@stratos.local (Admin)",
        size=12.5,
        bold=True,
        color=WHITE,
    )
    add_textbox(
        s8,
        0.90,
        6.56,
        11.55,
        0.28,
        "Verified Quality Gates:  72 / 72 Isolated pytest Passed   •   7 / 7 Playwright E2E Passed (0 Console / 5xx Errors)   •   Code-Split Bundle (<500 kB/chunk)",
        size=11.5,
        color=RGBColor(0x34, 0xD3, 0x99),
    )

    set_notes(
        s8,
        "Slide 8 (Transition to Live Demo): Switch directly to http://127.0.0.1:5173 and follow the 5-minute runbook "
        "in docs/presentation/SLIDE_DECK_MAP.md: EN/RU login -> Dashboard/Competitors -> Forecast/What-If/Advisor -> Analyst Anomalies/Reports -> Search -> Admin 403 + CRUD.",
    )

    PRES_DIR.mkdir(parents=True, exist_ok=True)
    prs.save(str(OUT_PPTX))
    print(f"[OK] Saved presentation deck: {OUT_PPTX.relative_to(REPO_ROOT)} ({len(prs.slides)} slides)")


if __name__ == "__main__":
    build_deck()
