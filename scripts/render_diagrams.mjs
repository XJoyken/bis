#!/usr/bin/env node
/**
 * Renders projector-grade Use-Case (PRES-06) and ER (PRES-07) diagrams
 * synchronized 1-to-1 with docs/architecture/USE_CASE_DIAGRAM.md and ER_DIAGRAM.md.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const require = createRequire(path.join(REPO_ROOT, "frontend", "package.json"));
const { chromium } = require("@playwright/test");

const ASSETS_DIR = path.join(REPO_ROOT, "docs", "presentation", "assets");
fs.mkdirSync(ASSETS_DIR, { recursive: true });

const USE_CASE_HTML = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    width: 1600px; height: 860px;
    background: #f8fafc;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    overflow: hidden;
  }
</style>
</head>
<body>
<svg width="1600" height="860" viewBox="0 0 1600 860" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <marker id="arr-exec" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#2563eb"/>
    </marker>
    <marker id="arr-anl" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#d97706"/>
    </marker>
    <marker id="arr-adm" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#dc2626"/>
    </marker>
    <filter id="shadow" x="-5%" y="-5%" width="110%" height="115%">
      <feDropShadow dx="0" dy="3" stdDeviation="4" flood-color="#0f172a" flood-opacity="0.08"/>
    </filter>
  </defs>

  <!-- System Boundary -->
  <rect x="470" y="24" width="1096" height="810" rx="18" fill="#ffffff" stroke="#cbd5e1" stroke-width="2.5" filter="url(#shadow)"/>
  <rect x="470" y="24" width="1096" height="54" rx="18" fill="#0f172a"/>
  <rect x="470" y="54" width="1096" height="24" fill="#0f172a"/>
  <text x="502" y="59" fill="#ffffff" font-size="21" font-weight="700" letter-spacing="0.4">StratOS ESS/DSS System Boundary — 11 Use Cases (PRES-06)</text>
  <text x="1536" y="58" fill="#94a3b8" font-size="15" font-weight="600" text-anchor="end">3 RBAC Actors • 100% Offline Ready</text>

  <!-- Left Actors Column -->
  <!-- Actor 1: Executive -->
  <g transform="translate(34, 88)" filter="url(#shadow)">
    <rect width="340" height="196" rx="16" fill="#eff6ff" stroke="#2563eb" stroke-width="2.5"/>
    <circle cx="58" cy="64" r="18" fill="none" stroke="#1d4ed8" stroke-width="3.5"/>
    <line x1="58" y1="82" x2="58" y2="128" stroke="#1d4ed8" stroke-width="3.5" stroke-linecap="round"/>
    <line x1="34" y1="98" x2="82" y2="98" stroke="#1d4ed8" stroke-width="3.5" stroke-linecap="round"/>
    <line x1="58" y1="128" x2="38" y2="158" stroke="#1d4ed8" stroke-width="3.5" stroke-linecap="round"/>
    <line x1="58" y1="128" x2="78" y2="158" stroke="#1d4ed8" stroke-width="3.5" stroke-linecap="round"/>
    <text x="108" y="64" fill="#1e3a8a" font-size="22" font-weight="800">Executive</text>
    <rect x="108" y="76" width="112" height="24" rx="12" fill="#2563eb"/>
    <text x="164" y="93" fill="#ffffff" font-size="13" font-weight="700" text-anchor="middle">executive</text>
    <text x="108" y="124" fill="#334155" font-size="15">CEO / Strategic Decision-Maker</text>
    <text x="108" y="146" fill="#475569" font-size="14">KPIs, Forecasts, What-If, Advisor</text>
    <text x="108" y="168" fill="#64748b" font-size="13" font-weight="600">8 Use Cases (403 on Admin/Triage)</text>
  </g>

  <!-- Actor 2: Financial Analyst -->
  <g transform="translate(34, 332)" filter="url(#shadow)">
    <rect width="340" height="196" rx="16" fill="#fffbeb" stroke="#d97706" stroke-width="2.5"/>
    <circle cx="58" cy="64" r="18" fill="none" stroke="#b45309" stroke-width="3.5"/>
    <line x1="58" y1="82" x2="58" y2="128" stroke="#b45309" stroke-width="3.5" stroke-linecap="round"/>
    <line x1="34" y1="98" x2="82" y2="98" stroke="#b45309" stroke-width="3.5" stroke-linecap="round"/>
    <line x1="58" y1="128" x2="38" y2="158" stroke="#b45309" stroke-width="3.5" stroke-linecap="round"/>
    <line x1="58" y1="128" x2="78" y2="158" stroke="#b45309" stroke-width="3.5" stroke-linecap="round"/>
    <text x="108" y="64" fill="#78350f" font-size="22" font-weight="800">Financial Analyst</text>
    <rect x="108" y="76" width="96" height="24" rx="12" fill="#d97706"/>
    <text x="156" y="93" fill="#ffffff" font-size="13" font-weight="700" text-anchor="middle">analyst</text>
    <text x="108" y="124" fill="#334155" font-size="15">FP&amp;A &amp; Risk Operations</text>
    <text x="108" y="146" fill="#475569" font-size="13">All Analytics, Triage &amp; CSV/Reports</text>
    <text x="108" y="168" fill="#64748b" font-size="13" font-weight="600">10 Use Cases (403 on Admin)</text>
  </g>

  <!-- Actor 3: System Administrator -->
  <g transform="translate(34, 576)" filter="url(#shadow)">
    <rect width="340" height="196" rx="16" fill="#fef2f2" stroke="#dc2626" stroke-width="2.5"/>
    <circle cx="58" cy="64" r="18" fill="none" stroke="#b91c1c" stroke-width="3.5"/>
    <line x1="58" y1="82" x2="58" y2="128" stroke="#b91c1c" stroke-width="3.5" stroke-linecap="round"/>
    <line x1="34" y1="98" x2="82" y2="98" stroke="#b91c1c" stroke-width="3.5" stroke-linecap="round"/>
    <line x1="58" y1="128" x2="38" y2="158" stroke="#b91c1c" stroke-width="3.5" stroke-linecap="round"/>
    <line x1="58" y1="128" x2="78" y2="158" stroke="#b91c1c" stroke-width="3.5" stroke-linecap="round"/>
    <text x="108" y="64" fill="#7f1d1d" font-size="22" font-weight="800">System Admin</text>
    <rect x="108" y="76" width="84" height="24" rx="12" fill="#dc2626"/>
    <text x="150" y="93" fill="#ffffff" font-size="13" font-weight="700" text-anchor="middle">admin</text>
    <text x="108" y="124" fill="#334155" font-size="15">Platform Governance &amp; RBAC</text>
    <text x="108" y="146" fill="#475569" font-size="13">Users, Companies, Macro, DB Reset</text>
    <text x="108" y="168" fill="#64748b" font-size="13" font-weight="600">Exclusive /admin CRUD Access</text>
  </g>

  <!-- Use Case Groups inside System Boundary -->
  <!-- Group 1: Shared Core Platform (All 3 Actors) -->
  <rect x="502" y="100" width="1032" height="148" rx="12" fill="#f1f5f9" stroke="#cbd5e1" stroke-width="1.5"/>
  <text x="522" y="126" fill="#334155" font-size="14" font-weight="700" letter-spacing="0.5">SHARED PLATFORM ACCESS (ALL 3 ACTORS)</text>

  <g transform="translate(522, 142)">
    <rect width="318" height="86" rx="43" fill="#ffffff" stroke="#475569" stroke-width="2"/>
    <text x="159" y="36" fill="#0f172a" font-size="15" font-weight="700" text-anchor="middle">UC-01: Auth, Quick Login &amp; Profile</text>
    <text x="159" y="59" fill="#64748b" font-size="13" text-anchor="middle">JWT • 1-Click Demo • DEMO-01</text>
  </g>
  <g transform="translate(859, 142)">
    <rect width="318" height="86" rx="43" fill="#ffffff" stroke="#475569" stroke-width="2"/>
    <text x="159" y="36" fill="#0f172a" font-size="15" font-weight="700" text-anchor="middle">UC-02: Switch UI Language (EN / RU)</text>
    <text x="159" y="59" fill="#64748b" font-size="13" text-anchor="middle">703 Keys • Persistent • DEMO-02</text>
  </g>
  <g transform="translate(1196, 142)">
    <rect width="318" height="86" rx="43" fill="#ffffff" stroke="#475569" stroke-width="2"/>
    <text x="159" y="36" fill="#0f172a" font-size="15" font-weight="700" text-anchor="middle">UC-10: Global 4-Entity Search</text>
    <text x="159" y="59" fill="#64748b" font-size="13" text-anchor="middle">Companies, Risks, Scenarios, Reports</text>
  </g>

  <!-- Group 2: Executive & Analyst Decision Suite -->
  <rect x="502" y="268" width="1032" height="254" rx="12" fill="#eff6ff" stroke="#93c5fd" stroke-width="1.5"/>
  <text x="522" y="294" fill="#1e40af" font-size="14" font-weight="700" letter-spacing="0.5">EXECUTIVE &amp; ANALYST ANALYTICS, ML &amp; STRATEGY SUITE</text>

  <g transform="translate(522, 310)">
    <rect width="318" height="86" rx="43" fill="#ffffff" stroke="#2563eb" stroke-width="2"/>
    <text x="159" y="36" fill="#0f172a" font-size="15" font-weight="700" text-anchor="middle">UC-03: KPI Dashboard &amp; Drill-Down</text>
    <text x="159" y="59" fill="#475569" font-size="13" text-anchor="middle">Plan vs Actual • Region &amp; Product</text>
  </g>
  <g transform="translate(859, 310)">
    <rect width="318" height="86" rx="43" fill="#ffffff" stroke="#2563eb" stroke-width="2"/>
    <text x="159" y="36" fill="#0f172a" font-size="15" font-weight="700" text-anchor="middle">UC-04: Competitors &amp; FRED Macro</text>
    <text x="159" y="59" fill="#475569" font-size="13" text-anchor="middle">4 Peers (2021–2026) • Pearson r</text>
  </g>
  <g transform="translate(1196, 310)">
    <rect width="318" height="86" rx="43" fill="#ffffff" stroke="#2563eb" stroke-width="2"/>
    <text x="159" y="36" fill="#0f172a" font-size="15" font-weight="700" text-anchor="middle">UC-06: ML Forecasting Engine</text>
    <text x="159" y="59" fill="#475569" font-size="13" text-anchor="middle">HGB / Ridge • CI Bands • MAPE / R²</text>
  </g>
  <g transform="translate(650, 416)">
    <rect width="360" height="86" rx="43" fill="#ffffff" stroke="#2563eb" stroke-width="2"/>
    <text x="180" y="36" fill="#0f172a" font-size="15" font-weight="700" text-anchor="middle">UC-07: What-If Scenario Simulator</text>
    <text x="180" y="59" fill="#475569" font-size="13" text-anchor="middle">6 Strategic Levers • Save &amp; Compare</text>
  </g>
  <g transform="translate(1050, 416)">
    <rect width="370" height="86" rx="43" fill="#ffffff" stroke="#2563eb" stroke-width="2"/>
    <text x="185" y="36" fill="#0f172a" font-size="15" font-weight="700" text-anchor="middle">UC-08: Executive Decision Advisor</text>
    <text x="185" y="59" fill="#475569" font-size="13" text-anchor="middle">1-Click Brief • Grounded Offline Q&amp;A</text>
  </g>

  <!-- Group 3: Analyst & Admin Operations -->
  <rect x="502" y="542" width="1032" height="132" rx="12" fill="#fffbeb" stroke="#fcd34d" stroke-width="1.5"/>
  <text x="522" y="568" fill="#92400e" font-size="14" font-weight="700" letter-spacing="0.5">RISK OPERATIONS &amp; DATA INGESTION (ANALYST + ADMIN; 403 FOR EXECUTIVE)</text>

  <g transform="translate(546, 582)">
    <rect width="450" height="76" rx="38" fill="#ffffff" stroke="#d97706" stroke-width="2"/>
    <text x="225" y="33" fill="#0f172a" font-size="15" font-weight="700" text-anchor="middle">UC-05: ML Anomaly Detection &amp; Risk Triage</text>
    <text x="225" y="55" fill="#475569" font-size="13" text-anchor="middle">IsolationForest + Z-Score • Open -&gt; Mitigated Workflow</text>
  </g>
  <g transform="translate(1036, 582)">
    <rect width="450" height="76" rx="38" fill="#ffffff" stroke="#d97706" stroke-width="2"/>
    <text x="225" y="33" fill="#0f172a" font-size="15" font-weight="700" text-anchor="middle">UC-09: Strategic Reports Export &amp; CSV Import</text>
    <text x="225" y="55" fill="#475569" font-size="13" text-anchor="middle">Auto-Draft MD / Print-PDF • Validated CSV Upsert</text>
  </g>

  <!-- Group 4: Admin-Only Governance -->
  <rect x="502" y="692" width="1032" height="122" rx="12" fill="#fef2f2" stroke="#fca5a5" stroke-width="1.5"/>
  <text x="522" y="718" fill="#991b1b" font-size="14" font-weight="700" letter-spacing="0.5">SYSTEM ADMINISTRATION (STRICTLY ADMIN ONLY — DEMO-04)</text>

  <g transform="translate(620, 730)">
    <rect width="796" height="68" rx="34" fill="#ffffff" stroke="#dc2626" stroke-width="2.5"/>
    <text x="398" y="30" fill="#7f1d1d" font-size="16" font-weight="800" text-anchor="middle">UC-11: Admin Panel CRUD (Users, Companies, Macro/Thresholds) + Audit Log &amp; 1-Click DB Reset</text>
    <text x="398" y="52" fill="#475569" font-size="13.5" text-anchor="middle">Backend Enforces HTTP 403 Forbidden for Executive &amp; Analyst Roles</text>
  </g>

  <!-- Clean Routing Connectors from Actors to Groups -->
  <!-- Executive -> Shared & Analytics -->
  <path d="M 374 166 C 430 166, 440 174, 498 174" fill="none" stroke="#2563eb" stroke-width="3" marker-end="url(#arr-exec)"/>
  <path d="M 374 206 C 432 206, 434 352, 498 352" fill="none" stroke="#2563eb" stroke-width="3" marker-end="url(#arr-exec)"/>

  <!-- Analyst -> Shared, Analytics, Risk Ops -->
  <path d="M 374 396 C 414 396, 424 198, 498 198" fill="none" stroke="#d97706" stroke-width="2.8" stroke-dasharray="7 4" marker-end="url(#arr-anl)"/>
  <path d="M 374 430 C 430 430, 440 420, 498 420" fill="none" stroke="#d97706" stroke-width="3" marker-end="url(#arr-anl)"/>
  <path d="M 374 466 C 430 466, 438 608, 498 608" fill="none" stroke="#d97706" stroke-width="3" marker-end="url(#arr-anl)"/>

  <!-- Admin -> Shared, Risk Ops, Admin Only -->
  <path d="M 374 636 C 402 636, 412 222, 498 222" fill="none" stroke="#dc2626" stroke-width="2.5" stroke-dasharray="7 4" marker-end="url(#arr-adm)"/>
  <path d="M 374 672 C 425 672, 435 636, 498 636" fill="none" stroke="#dc2626" stroke-width="2.8" marker-end="url(#arr-adm)"/>
  <path d="M 374 714 C 432 714, 438 756, 498 756" fill="none" stroke="#dc2626" stroke-width="3.5" marker-end="url(#arr-adm)"/>
</svg>
</body>
</html>`;

const ER_HTML = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    width: 1760px; height: 920px;
    background: #f8fafc;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    overflow: hidden;
  }
  .canvas {
    position: relative;
    width: 1760px; height: 920px;
    padding: 20px 24px;
  }
  svg.links {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }
  .entity {
    position: absolute;
    background: #ffffff;
    border: 2px solid #cbd5e1;
    border-radius: 10px;
    box-shadow: 0 3px 10px rgba(15, 23, 42, 0.08);
    overflow: hidden;
  }
  .entity.core { border-color: #2563eb; }
  .entity.analytics { border-color: #7c3aed; }
  .entity.gov { border-color: #dc2626; }
  .hdr {
    padding: 7px 11px;
    font-size: 14px;
    font-weight: 800;
    letter-spacing: 0.4px;
    color: #ffffff;
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .core .hdr { background: #1e3a8a; }
  .analytics .hdr { background: #5b21b6; }
  .gov .hdr { background: #991b1b; }
  .tag {
    font-size: 10.5px;
    font-weight: 700;
    opacity: 0.88;
    background: rgba(255,255,255,0.16);
    padding: 1px 6px;
    border-radius: 99px;
  }
  .cols {
    padding: 6px 10px 8px;
    font-size: 12.2px;
    line-height: 1.48;
    color: #1e293b;
  }
  .row {
    display: flex;
    align-items: center;
    gap: 6px;
    white-space: nowrap;
  }
  .k {
    display: inline-block;
    min-width: 24px;
    text-align: center;
    font-size: 10px;
    font-weight: 800;
    padding: 0px 4px;
    border-radius: 4px;
  }
  .pk { background: #fef3c7; color: #92400e; border: 1px solid #f59e0b; }
  .fk { background: #dbeafe; color: #1e40af; border: 1px solid #60a5fa; }
  .uk { background: #ede9fe; color: #5b21b6; border: 1px solid #a78bfa; }
  .col-name { font-weight: 600; color: #0f172a; }
  .col-type { color: #64748b; margin-left: auto; font-size: 11px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
  .legend {
    position: absolute;
    left: 24px; right: 24px; bottom: 14px;
    height: 44px;
    background: #0f172a;
    color: #e2e8f0;
    border-radius: 10px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 20px;
    font-size: 13.5px;
    font-weight: 600;
  }
  .legend-items { display: flex; gap: 20px; align-items: center; }
  .dot { display: inline-block; width: 11px; height: 11px; border-radius: 3px; margin-right: 6px; vertical-align: middle; }
</style>
</head>
<body>
<div class="canvas">
  <svg class="links" width="1760" height="920" viewBox="0 0 1760 920" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <marker id="fk-end" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
        <path d="M 0 1 L 10 5 L 0 9 z" fill="#475569"/>
      </marker>
    </defs>
    <!-- ROLES -> USERS -->
    <path d="M 278 96 L 340 96" stroke="#991b1b" stroke-width="2.4" fill="none" marker-end="url(#fk-end)"/>
    <text x="288" y="88" font-size="11" font-weight="700" fill="#991b1b">1 : N</text>

    <!-- USERS -> AUDIT_LOGS -->
    <path d="M 650 86 L 730 86" stroke="#991b1b" stroke-width="2.2" fill="none" marker-end="url(#fk-end)"/>
    <text x="665" y="78" font-size="11" font-weight="700" fill="#991b1b">1 : N</text>

    <!-- USERS -> FINANCIAL_RECORDS (imported_by_id) -->
    <path d="M 495 232 L 495 288" stroke="#64748b" stroke-width="2" stroke-dasharray="5 4" fill="none" marker-end="url(#fk-end)"/>

    <!-- COMPANIES -> FINANCIAL_RECORDS -->
    <path d="M 332 415 L 406 415" stroke="#2563eb" stroke-width="2.6" fill="none" marker-end="url(#fk-end)"/>
    <text x="348" y="407" font-size="11" font-weight="700" fill="#1e40af">1 : N</text>

    <!-- FINANCIAL_RECORDS -> ANOMALIES -->
    <path d="M 758 430 L 826 430" stroke="#7c3aed" stroke-width="2.4" fill="none" marker-end="url(#fk-end)"/>
    <text x="772" y="422" font-size="11" font-weight="700" fill="#5b21b6">1 : N</text>

    <!-- COMPANIES -> SCENARIOS -->
    <path d="M 178 486 L 178 690 L 406 690" stroke="#7c3aed" stroke-width="2.4" fill="none" marker-end="url(#fk-end)"/>
    <text x="192" y="680" font-size="11" font-weight="700" fill="#5b21b6">1 : N (company_id)</text>

    <!-- SCENARIOS -> REPORTS -->
    <path d="M 1184 715 L 1260 715" stroke="#7c3aed" stroke-width="2.4" fill="none" marker-end="url(#fk-end)"/>
    <text x="1198" y="707" font-size="11" font-weight="700" fill="#5b21b6">1 : N</text>

    <!-- MACRO_INDICATORS -> FORECAST_RUNS (feature input alignment) -->
    <path d="M 1570 182 L 1570 298" stroke="#2563eb" stroke-width="2.2" stroke-dasharray="5 4" fill="none" marker-end="url(#fk-end)"/>
    <text x="1580" y="250" font-size="11" font-weight="700" fill="#1e40af">FRED features</text>

    <!-- ALERT_THRESHOLDS -> ANOMALIES (rule input) -->
    <path d="M 1220 202 L 1220 288" stroke="#991b1b" stroke-width="2" stroke-dasharray="5 4" fill="none" marker-end="url(#fk-end)"/>
    <text x="1102" y="250" font-size="11" font-weight="700" fill="#991b1b">threshold rules</text>
  </svg>

  <!-- ROW 1: Identity, Governance & Macro -->
  <div class="entity gov" style="left:24px; top:24px; width:254px;">
    <div class="hdr"><span>ROLES</span><span class="tag">RBAC</span></div>
    <div class="cols">
      <div class="row"><span class="k pk">PK</span><span class="col-name">id</span><span class="col-type">int</span></div>
      <div class="row"><span class="k uk">UK</span><span class="col-name">code</span><span class="col-type">varchar(32)</span></div>
      <div class="row"><span class="col-name">name</span><span class="col-type">varchar(64)</span></div>
      <div class="row"><span class="col-name">description</span><span class="col-type">varchar(255)</span></div>
    </div>
  </div>

  <div class="entity gov" style="left:344px; top:24px; width:306px;">
    <div class="hdr"><span>USERS</span><span class="tag">AUTH</span></div>
    <div class="cols">
      <div class="row"><span class="k pk">PK</span><span class="col-name">id</span><span class="col-type">int</span></div>
      <div class="row"><span class="k fk">FK</span><span class="col-name">role_id -&gt; roles.id</span><span class="col-type">int</span></div>
      <div class="row"><span class="k uk">UK</span><span class="col-name">email</span><span class="col-type">varchar(160)</span></div>
      <div class="row"><span class="col-name">password_hash</span><span class="col-type">varchar(255)</span></div>
      <div class="row"><span class="col-name">full_name, department</span><span class="col-type">varchar</span></div>
      <div class="row"><span class="col-name">preferred_locale (en/ru)</span><span class="col-type">varchar(8)</span></div>
      <div class="row"><span class="col-name">is_active, created_at</span><span class="col-type">bool, dt</span></div>
    </div>
  </div>

  <div class="entity gov" style="left:734px; top:24px; width:336px;">
    <div class="hdr"><span>AUDIT_LOGS</span><span class="tag">COMPLIANCE</span></div>
    <div class="cols">
      <div class="row"><span class="k pk">PK</span><span class="col-name">id</span><span class="col-type">int</span></div>
      <div class="row"><span class="k fk">FK</span><span class="col-name">actor_id -&gt; users.id</span><span class="col-type">int?</span></div>
      <div class="row"><span class="col-name">action (LOGIN/CRUD/RESET)</span><span class="col-type">varchar(64)</span></div>
      <div class="row"><span class="col-name">entity_type, entity_id</span><span class="col-type">varchar</span></div>
      <div class="row"><span class="col-name">details_json</span><span class="col-type">text</span></div>
      <div class="row"><span class="col-name">created_at</span><span class="col-type">datetime</span></div>
    </div>
  </div>

  <div class="entity gov" style="left:1150px; top:24px; width:280px;">
    <div class="hdr"><span>ALERT_THRESHOLDS</span><span class="tag">RULES</span></div>
    <div class="cols">
      <div class="row"><span class="k pk">PK</span><span class="col-name">id</span><span class="col-type">int</span></div>
      <div class="row"><span class="k fk">FK</span><span class="col-name">company_id -&gt; companies</span><span class="col-type">int?</span></div>
      <div class="row"><span class="k fk">FK</span><span class="col-name">updated_by_id -&gt; users</span><span class="col-type">int?</span></div>
      <div class="row"><span class="col-name">metric_key</span><span class="col-type">varchar(64)</span></div>
      <div class="row"><span class="col-name">warn_value, critical_value</span><span class="col-type">float</span></div>
      <div class="row"><span class="col-name">updated_at</span><span class="col-type">datetime</span></div>
    </div>
  </div>

  <div class="entity core" style="left:1456px; top:24px; width:280px;">
    <div class="hdr"><span>MACRO_INDICATORS</span><span class="tag">FRED</span></div>
    <div class="cols">
      <div class="row"><span class="k pk">PK</span><span class="col-name">id</span><span class="col-type">int</span></div>
      <div class="row"><span class="k uk">UK</span><span class="col-name">period_date + series_code</span><span class="col-type">date, str</span></div>
      <div class="row"><span class="col-name">indicator_name</span><span class="col-type">varchar</span></div>
      <div class="row"><span class="col-name">value</span><span class="col-type">float</span></div>
      <div class="row"><span class="col-name">unit, source (FRED)</span><span class="col-type">varchar</span></div>
    </div>
  </div>

  <!-- ROW 2: Core Multi-Company Financial Data & Anomalies -->
  <div class="entity core" style="left:24px; top:302px; width:308px;">
    <div class="hdr"><span>COMPANIES</span><span class="tag">4 PEERS</span></div>
    <div class="cols">
      <div class="row"><span class="k pk">PK</span><span class="col-name">id</span><span class="col-type">int</span></div>
      <div class="row"><span class="k uk">UK</span><span class="col-name">slug</span><span class="col-type">varchar(64)</span></div>
      <div class="row"><span class="col-name">name, ticker</span><span class="col-type">varchar</span></div>
      <div class="row"><span class="col-name">sector, headquarters</span><span class="col-type">varchar</span></div>
      <div class="row"><span class="col-name">is_primary, brand_color</span><span class="col-type">bool, hex</span></div>
      <div class="row"><span class="col-name">created_at</span><span class="col-type">datetime</span></div>
    </div>
  </div>

  <div class="entity core" style="left:410px; top:292px; width:348px;">
    <div class="hdr"><span>FINANCIAL_RECORDS</span><span class="tag">2,592 ROWS</span></div>
    <div class="cols">
      <div class="row"><span class="k pk">PK</span><span class="col-name">id</span><span class="col-type">int</span></div>
      <div class="row"><span class="k fk">FK</span><span class="col-name">company_id -&gt; companies.id</span><span class="col-type">int</span></div>
      <div class="row"><span class="k fk">FK</span><span class="col-name">imported_by_id -&gt; users.id</span><span class="col-type">int?</span></div>
      <div class="row"><span class="k uk">UK</span><span class="col-name">period_date, region, product_line</span><span class="col-type">composite</span></div>
      <div class="row"><span class="col-name">revenue_actual, revenue_plan</span><span class="col-type">float</span></div>
      <div class="row"><span class="col-name">cogs, opex, ebitda</span><span class="col-type">float</span></div>
      <div class="row"><span class="col-name">net_profit_actual, net_profit_plan</span><span class="col-type">float</span></div>
      <div class="row"><span class="col-name">operating_cash_flow, sales_volume</span><span class="col-type">float, int</span></div>
      <div class="row"><span class="col-name">market_share_pct</span><span class="col-type">float</span></div>
    </div>
  </div>

  <div class="entity analytics" style="left:830px; top:292px; width:434px;">
    <div class="hdr"><span>ANOMALIES</span><span class="tag">ISOLATION FOREST + Z</span></div>
    <div class="cols">
      <div class="row"><span class="k pk">PK</span><span class="col-name">id</span><span class="col-type">int</span></div>
      <div class="row"><span class="k fk">FK</span><span class="col-name">company_id -&gt; companies.id</span><span class="col-type">int</span></div>
      <div class="row"><span class="k fk">FK</span><span class="col-name">financial_record_id -&gt; financial_records.id</span><span class="col-type">int?</span></div>
      <div class="row"><span class="k fk">FK</span><span class="col-name">assigned_to_id -&gt; users.id</span><span class="col-type">int?</span></div>
      <div class="row"><span class="col-name">period_date, region, product_line, metric_name</span><span class="col-type">date, str</span></div>
      <div class="row"><span class="col-name">actual_value, expected_value, anomaly_score</span><span class="col-type">float</span></div>
      <div class="row"><span class="col-name">detection_method, severity, status</span><span class="col-type">enum str</span></div>
      <div class="row"><span class="col-name">title, summary, resolution_notes</span><span class="col-type">text</span></div>
    </div>
  </div>

  <div class="entity analytics" style="left:1310px; top:302px; width:426px;">
    <div class="hdr"><span>FORECAST_RUNS</span><span class="tag">SCIKIT-LEARN ML</span></div>
    <div class="cols">
      <div class="row"><span class="k pk">PK</span><span class="col-name">id</span><span class="col-type">int</span></div>
      <div class="row"><span class="k fk">FK</span><span class="col-name">company_id -&gt; companies.id</span><span class="col-type">int</span></div>
      <div class="row"><span class="k fk">FK</span><span class="col-name">created_by_id -&gt; users.id</span><span class="col-type">int?</span></div>
      <div class="row"><span class="col-name">target_metric, model_name, horizon_months</span><span class="col-type">str, int</span></div>
      <div class="row"><span class="col-name">mape, mae, r2_score</span><span class="col-type">float</span></div>
      <div class="row"><span class="col-name">feature_importances_json</span><span class="col-type">text (JSON)</span></div>
      <div class="row"><span class="col-name">predictions_json (point + lower/upper CI)</span><span class="col-type">text (JSON)</span></div>
      <div class="row"><span class="col-name">created_at</span><span class="col-type">datetime</span></div>
    </div>
  </div>

  <!-- ROW 3: What-If Scenarios & Strategic Reports -->
  <div class="entity analytics" style="left:410px; top:606px; width:774px;">
    <div class="hdr"><span>SCENARIOS</span><span class="tag">WHAT-IF SIMULATOR • SEARCHABLE</span></div>
    <div class="cols" style="display:grid; grid-template-columns: 1fr 1fr; gap: 2px 24px;">
      <div class="row"><span class="k pk">PK</span><span class="col-name">id</span><span class="col-type">int</span></div>
      <div class="row"><span class="col-name">price_change_pct, marketing_change_pct</span><span class="col-type">float</span></div>
      <div class="row"><span class="k fk">FK</span><span class="col-name">company_id -&gt; companies.id</span><span class="col-type">int</span></div>
      <div class="row"><span class="col-name">cost_efficiency_pct, rate_shock_bps</span><span class="col-type">float</span></div>
      <div class="row"><span class="k fk">FK</span><span class="col-name">created_by_id -&gt; users.id</span><span class="col-type">int?</span></div>
      <div class="row"><span class="col-name">inflation_shock_pct, competitor_aggression_pct</span><span class="col-type">float</span></div>
      <div class="row"><span class="col-name">name, description, horizon_months</span><span class="col-type">str, int</span></div>
      <div class="row"><span class="col-name">baseline_totals_json, projected_totals_json</span><span class="col-type">text</span></div>
      <div class="row"><span class="col-name">breakeven_risk_level</span><span class="col-type">varchar(24)</span></div>
      <div class="row"><span class="col-name">created_at, updated_at</span><span class="col-type">datetime</span></div>
    </div>
  </div>

  <div class="entity analytics" style="left:1264px; top:606px; width:472px;">
    <div class="hdr"><span>REPORTS</span><span class="tag">MD / HTML-PDF • SEARCHABLE</span></div>
    <div class="cols">
      <div class="row"><span class="k pk">PK</span><span class="col-name">id</span><span class="col-type">int</span></div>
      <div class="row"><span class="k fk">FK</span><span class="col-name">company_id -&gt; companies.id</span><span class="col-type">int</span></div>
      <div class="row"><span class="k fk">FK</span><span class="col-name">scenario_id -&gt; scenarios.id</span><span class="col-type">int?</span></div>
      <div class="row"><span class="k fk">FK</span><span class="col-name">author_id -&gt; users.id</span><span class="col-type">int?</span></div>
      <div class="row"><span class="col-name">title, executive_summary, content_markdown</span><span class="col-type">text</span></div>
      <div class="row"><span class="col-name">status (draft / published), created_at, updated_at</span><span class="col-type">str, dt</span></div>
    </div>
  </div>

  <div class="legend">
    <span>StratOS Relational Schema — 11 Entities (SQLAlchemy 2.0 • PostgreSQL 16 (psycopg3) • Native Foreign Keys • 100% Offline Docker)</span>
    <div class="legend-items">
      <span><span class="dot" style="background:#1e3a8a"></span>Core Financial &amp; Macro (3)</span>
      <span><span class="dot" style="background:#5b21b6"></span>ML, Risks, Scenarios &amp; Reports (4)</span>
      <span><span class="dot" style="background:#991b1b"></span>Auth, RBAC, Thresholds &amp; Audit (4)</span>
    </div>
  </div>
</div>
</body>
</html>`;

async function renderHtml(browser, html, width, height, outPath) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2 });
  await page.setContent(html, { waitUntil: "load" });
  await page.screenshot({ path: outPath, type: "png" });
  await page.close();
  console.log(`[OK] Rendered ${path.relative(REPO_ROOT, outPath)} (${width * 2}x${height * 2}px)`);
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  try {
    await renderHtml(browser, USE_CASE_HTML, 1600, 860, path.join(ASSETS_DIR, "use_case_diagram.png"));
    await renderHtml(browser, ER_HTML, 1760, 920, path.join(ASSETS_DIR, "er_diagram.png"));
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
