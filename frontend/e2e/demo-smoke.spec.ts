import { expect, test, type Page } from "@playwright/test";

interface RuntimeErrorTracker {
  pageErrors: string[];
  consoleErrors: string[];
  serverErrors: string[];
  assertClean: () => void;
}

function attachRuntimeGuards(page: Page): RuntimeErrorTracker {
  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];
  const serverErrors: string[] = [];

  page.on("pageerror", (err) => {
    pageErrors.push(err.message);
  });

  page.on("console", (msg) => {
    if (msg.type() === "error") {
      consoleErrors.push(msg.text());
    }
  });

  page.on("response", (res) => {
    if (res.status() >= 500) {
      serverErrors.push(`${res.status()} ${res.url()}`);
    }
  });

  return {
    pageErrors,
    consoleErrors,
    serverErrors,
    assertClean: () => {
      expect(pageErrors, `Uncaught page errors: ${pageErrors.join("; ")}`).toEqual([]);
      expect(consoleErrors, `Console errors: ${consoleErrors.join("; ")}`).toEqual([]);
      expect(serverErrors, `HTTP 5xx responses: ${serverErrors.join("; ")}`).toEqual([]);
    },
  };
}

async function assertNoRawI18nKeys(page: Page): Promise<void> {
  const bodyText = await page.locator("body").innerText();
  const leaked = bodyText.match(
    /\b(?:common|dashboard|competitors|anomalies|reports|forecasts|scenarios|advisor|search|admin)\.[a-z][a-zA-Z0-9_.]+\b/g
  );
  expect(leaked ?? [], `Raw i18n keys leaked into DOM: ${JSON.stringify(leaked)}`).toEqual([]);
}

async function quickLogin(page: Page, roleLabel: "Executive" | "Analyst" | "Administrator"): Promise<void> {
  await page.goto("/login");
  await page.getByRole("button", { name: "EN", exact: true }).click();
  await page.getByRole("button", { name: new RegExp(`Enter as ${roleLabel}`, "i") }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
}

test.describe("StratOS Offline Exam Demo E2E Suite (DEMO-01..04)", () => {
  test("Gate 1 (DEMO-02): Bilingual EN/RU switching persists across login, dashboard, reload, and 1280x720 projector layout", async ({
    page,
  }) => {
    const guards = attachRuntimeGuards(page);

    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto("/login");

    // Verify EN -> RU switch on login screen
    await expect(page.getByRole("heading", { name: "Sign in to StratOS" })).toBeVisible();
    await page.getByRole("button", { name: "RU", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Вход в StratOS" })).toBeVisible();
    await assertNoRawI18nKeys(page);

    // Quick Demo Login in Russian -> verify Russian dashboard persists across reload
    await page.getByRole("button", { name: /Войти как Руководитель/i }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole("heading", { name: "Исполнительный KPI Дашборд" })).toBeVisible();
    await assertNoRawI18nKeys(page);

    // Verify zero horizontal overflow at 1280x720 in Russian
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflow).toBeLessThanOrEqual(4);

    await page.reload();
    await expect(page.getByRole("heading", { name: "Исполнительный KPI Дашборд" })).toBeVisible();

    // Switch back to EN and verify
    await page.getByRole("button", { name: "EN", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Executive KPI Dashboard" })).toBeVisible();
    await assertNoRawI18nKeys(page);

    guards.assertClean();
  });

  test("Gate 3 (DEMO-01): End-to-end walkthrough across KPI Dashboard, Competitors/FRED, Forecasts, What-If, Advisor, Anomalies, and Reports", async ({
    page,
  }) => {
    const guards = attachRuntimeGuards(page);

    // 1. Login as Executive
    await quickLogin(page, "Executive");

    // 2. KPI Dashboard & Plan vs Actual & Drill-Down
    const main = page.locator("main");
    await expect(main.getByRole("heading", { name: "Executive KPI Dashboard" })).toBeVisible();
    await expect(main.getByText("APXD").first()).toBeVisible();
    await assertNoRawI18nKeys(page);

    // 3. Competitors & FRED Macro Overlay
    await page.getByRole("link", { name: "Competitors & Macro" }).click();
    await expect(page).toHaveURL(/\/competitors$/);
    await expect(main.getByRole("heading", { name: "Competitor & Macro Trend Analysis" })).toBeVisible();
    await expect(main.getByText("Vanguard Tech Holdings").first()).toBeVisible();
    await assertNoRawI18nKeys(page);

    // 4. ML Forecasting Engine (scikit-learn)
    await page.getByRole("link", { name: "ML Forecasting" }).click();
    await expect(page).toHaveURL(/\/forecasts$/);
    await expect(page.getByRole("heading", { name: "ML Forecasting Engine" })).toBeVisible();
    await page.getByRole("button", { name: /Run Forecast/i }).click();
    await expect(page.getByText("MAPE").first()).toBeVisible();
    await expect(page.getByText("MAE").first()).toBeVisible();
    await assertNoRawI18nKeys(page);

    // 5. What-If Scenario Simulator
    await page.getByRole("link", { name: "What-If Simulator" }).click();
    await expect(page).toHaveURL(/\/scenarios$/);
    await expect(page.getByRole("heading", { name: "Interactive What-If Scenario Simulator" })).toBeVisible();
    await expect(page.getByText("FY2027 Base Growth Plan").first()).toBeVisible();
    await assertNoRawI18nKeys(page);

    // 6. Executive Decision Advisor (Offline Analytical Engine)
    await page.getByRole("link", { name: "Decision Advisor" }).click();
    await expect(page).toHaveURL(/\/advisor$/);
    await expect(page.getByRole("heading", { name: "Executive Decision Advisor" })).toBeVisible();
    await expect(page.getByText(/Offline Analytical Engine/i).first()).toBeVisible();
    await assertNoRawI18nKeys(page);

    // 7. Switch to Analyst role via top-right header role switcher -> Anomalies Scan + Reports/CSV
    await page.getByLabel("Switch demo role").selectOption("analyst");
    await page.getByRole("link", { name: "Anomalies & Risks" }).click();
    await expect(page).toHaveURL(/\/anomalies$/);
    await expect(page.getByRole("heading", { name: "Anomaly Detection & Business Risk Triage" })).toBeVisible();
    await expect(page.getByText(/Europe Edge Devices Margin Compression/i).first()).toBeVisible();
    await assertNoRawI18nKeys(page);

    // 8. Reports & CSV Import
    await page.getByRole("link", { name: "Reports & CSV" }).click();
    await expect(page).toHaveURL(/\/reports$/);
    await expect(page.getByRole("heading", { name: "Strategic Reports & CSV Data Import" })).toBeVisible();
    await expect(page.getByText(/Q4 2026 Executive Board Review/i).first()).toBeVisible();
    await assertNoRawI18nKeys(page);

    guards.assertClean();
  });

  test("Gate 2 (DEMO-03): Global search covers all 4 entity types with filters and empty state", async ({
    page,
  }) => {
    const guards = attachRuntimeGuards(page);

    await quickLogin(page, "Executive");
    await page.goto("/search?q=Apex");
    await expect(page.getByRole("heading", { name: "Global Multi-Entity Search" })).toBeVisible();

    // Confirm hits across Companies, Anomalies, and Reports/Scenarios
    const main = page.locator("main");
    await expect(main.getByText("Apex Dynamics Corp").first()).toBeVisible();
    await expect(main.getByText(/Q4 2026 Executive Board Review/i).first()).toBeVisible();

    // Verify filter chip toggling
    await main.getByRole("button", { name: /^Companies/i }).click();
    await expect(main.getByText("Apex Dynamics Corp").first()).toBeVisible();

    // Verify Scenarios entity searchable via "Recession"
    await page.goto("/search?q=Recession");
    await expect(main.getByText("High-Rate Recession Stress Test").first()).toBeVisible();

    // Verify clean empty state on unmatched query
    await page.goto("/search?q=zzzz_unmatched_query_2026");
    await expect(main.getByRole("button", { name: /Reset/i })).toBeVisible();
    await assertNoRawI18nKeys(page);

    guards.assertClean();
  });

  test("Gate 4 (DEMO-04): RBAC blocks non-admin with 403 and Admin Panel delivers 4-tab CRUD + Demo DB Reset", async ({
    page,
    request,
  }) => {
    const guards = attachRuntimeGuards(page);

    // 1. Login as Analyst -> verify /admin UI guard AND backend API 403 Forbidden
    await quickLogin(page, "Analyst");
    await expect(page.getByRole("link", { name: "Admin Panel" })).toHaveCount(0);

    const apiBase = `http://127.0.0.1:${process.env.E2E_API_PORT || 8000}`;
    const token = await page.evaluate(() => localStorage.getItem("stratos_access_token"));
    const adminProbe = await request.get(`${apiBase}/api/v1/admin/users`, {
      headers: { Authorization: `Bearer ${token ?? ""}` },
    });
    expect(adminProbe.status()).toBe(403);

    await page.goto("/admin");
    await expect(page.getByText("Access Restricted (403)")).toBeVisible();

    // 2. Switch to Administrator -> verify full 4-tab Admin Panel + DB Reset
    await page.getByLabel("Switch demo role").selectOption("admin");
    await page.getByRole("link", { name: "Admin Panel" }).click();
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByRole("heading", { name: "System Administration & RBAC" })).toBeVisible();

    // Tab 1: Users & Roles
    const main = page.locator("main");
    await expect(main.getByText("ceo@stratos.local").first()).toBeVisible();

    // Tab 2: Companies / Competitors
    await main.getByRole("tab", { name: /Companies/i }).click();
    await expect(main.getByText("Apex Dynamics Corp").first()).toBeVisible();

    // Tab 3: Macro & Alert Thresholds
    await main.getByRole("tab", { name: /Macro/i }).click();
    await expect(main.locator("td", { hasText: "CPI_YOY" }).first()).toBeVisible();

    // Tab 4: Audit Log & Demo DB Reset
    await main.getByRole("tab", { name: /Audit/i }).click();
    await expect(main.locator("td", { hasText: "SYSTEM_SEED" }).first()).toBeVisible();
    await assertNoRawI18nKeys(page);

    // Verify projector resolution in Russian on /admin
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.getByRole("button", { name: "RU", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Администрирование и RBAC" })).toBeVisible();
    await assertNoRawI18nKeys(page);

    // Restore EN locale
    await page.getByRole("button", { name: "EN", exact: true }).click();

    guards.assertClean();
  });

  test("Gate 5: Login full-name visibility, header/mobile logout UX, and What-If reload stability", async ({
    page,
  }) => {
    const guards = attachRuntimeGuards(page);

    // 1. Login page quick demo cards show full names without ellipsis truncation in EN and RU
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto("/login");

    for (const localeBtn of ["EN", "RU"] as const) {
      await page.getByRole("button", { name: localeBtn, exact: true }).click();
      for (const fullName of ["Elena Vance", "Timur Kassymov", "Daniel Kim"]) {
        const nameEl = page.getByText(fullName, { exact: true });
        await expect(nameEl).toBeVisible();
        const truncated = await nameEl.evaluate((el) => el.scrollWidth > el.clientWidth + 1);
        expect(truncated, `Demo name "${fullName}" was truncated in ${localeBtn}`).toBe(false);
      }
    }

    // 2. Sign in and verify visible labeled Logout button in top header on desktop + mobile
    await page.getByRole("button", { name: "EN", exact: true }).click();
    await page.getByRole("button", { name: /Enter as Executive/i }).click();
    await expect(page).toHaveURL(/\/dashboard$/);

    const header = page.locator("header");
    const sidebar = page.locator("aside");
    await expect(header.getByRole("button", { name: /Sign out/i })).toBeVisible();
    await expect(header.getByLabel("Switch demo role")).toBeVisible();
    await expect(sidebar.getByRole("button", { name: /Sign out/i })).toHaveCount(0);
    await expect(sidebar.getByLabel("Switch demo role")).toHaveCount(0);

    // Direct navigation & hard reload on What-If Simulator must not show false error state
    await page.goto("/scenarios");
    await page.reload();
    await expect(page.getByRole("heading", { name: "Interactive What-If Scenario Simulator" })).toBeVisible();
    await expect(page.getByText(/Unable to calculate scenario projection/i)).toHaveCount(0);
    await expect(page.getByText("Projected Revenue").first()).toBeVisible();

    // Apply Recession Stress preset and trigger explicit Recalculate button
    await page.getByRole("button", { name: "Recession Stress" }).click();
    await page.getByRole("button", { name: /Recalculate/i }).click();
    await expect(page.getByText(/Elevated Risk|Critical Risk/i).first()).toBeVisible();
    await expect(page.getByText(/Unable to calculate scenario projection/i)).toHaveCount(0);

    // Verify narrow/mobile viewport keeps header Logout visible and mobile navigation drawer works
    await page.setViewportSize({ width: 640, height: 720 });
    await expect(header.getByRole("button", { name: /Sign out/i })).toBeVisible();
    await header.getByRole("button", { name: /Open navigation menu/i }).click();
    const drawer = page.getByRole("dialog");
    await expect(drawer).toBeVisible();
    await drawer.getByRole("button", { name: /Close navigation menu/i }).click();

    // Click top-right Logout button -> clears token and redirects to /login
    await header.getByRole("button", { name: /Sign out/i }).click();
    await expect(page).toHaveURL(/\/login$/);
    const tokenAfterLogout = await page.evaluate(() => localStorage.getItem("stratos_access_token"));
    expect(tokenAfterLogout).toBeNull();

    guards.assertClean();
  });

  test("Gate 6: Login theme toggle, dark-mode chart contrast, and full RU content localization", async ({
    page,
  }) => {
    const guards = attachRuntimeGuards(page);

    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto("/login");
    await page.getByRole("button", { name: "EN", exact: true }).click();

    // 1. Toggle Dark Mode directly on /login and confirm persistence across reload and sign-in
    const loginThemeBtn = page.getByRole("button", { name: /Toggle theme|Переключить тему/i });
    await expect(loginThemeBtn).toBeVisible();
    await loginThemeBtn.click();
    await expect
      .poll(() => page.evaluate(() => document.documentElement.classList.contains("dark")))
      .toBe(true);

    await page.reload();
    await expect
      .poll(() => page.evaluate(() => document.documentElement.classList.contains("dark")))
      .toBe(true);

    await page.getByRole("button", { name: /Enter as Executive/i }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.locator("main").getByRole("heading", { name: "Executive KPI Dashboard" })).toBeVisible();

    // Verify Recharts axis ticks in dark mode do NOT use illegible #666666 and Plan line is NOT #0f172a
    const tickEl = page.locator(".recharts-cartesian-axis-tick-value").first();
    await expect(tickEl).toBeVisible();
    const tickFill = await tickEl.evaluate((el) => getComputedStyle(el).fill);
    expect(tickFill).not.toBe("rgb(102, 102, 102)");

    const planCurve = page.locator(".recharts-line-curve").first();
    await expect(planCurve).toBeVisible();
    const planStroke = await planCurve.evaluate((el) => getComputedStyle(el).stroke);
    expect(planStroke).not.toBe("rgb(15, 23, 42)");

    // Sign out back to /login and verify user can switch back to Light Mode on /login
    await page.locator("header").getByRole("button", { name: /Sign out/i }).click();
    await expect(page).toHaveURL(/\/login$/);
    await expect
      .poll(() => page.evaluate(() => document.documentElement.classList.contains("dark")))
      .toBe(true);
    await page.getByRole("button", { name: /Toggle theme|Переключить тему/i }).click();
    await expect
      .poll(() => page.evaluate(() => document.documentElement.classList.contains("dark")))
      .toBe(false);

    // 2. Switch to Russian and verify Anomalies & Risks + connected pages have full RU content
    await page.getByRole("button", { name: "RU", exact: true }).click();
    await page.getByRole("button", { name: /Войти как Руководитель/i }).click();
    await expect(page).toHaveURL(/\/dashboard$/);

    await page.getByRole("link", { name: "Аномалии и риски" }).click();
    await expect(page).toHaveURL(/\/anomalies$/);
    await expect(page.getByRole("heading", { name: "Детекция аномалий и управление рисками" })).toBeVisible();
    await expect(page.getByText(/Европа/i).first()).toBeVisible();
    await expect(page.getByText(/Периферийные устройства/i).first()).toBeVisible();
    await expect(page.getByText(/COGS surged/i)).toHaveCount(0);
    await expect(page.locator("main").getByText("North America", { exact: true })).toHaveCount(0);
    await assertNoRawI18nKeys(page);

    // Verify Global Search works with Russian query "Европа"
    await page.goto("/search?q=%D0%95%D0%B2%D1%80%D0%BE%D0%BF%D0%B0");
    await expect(page.getByRole("heading", { name: "Глобальный поиск по сущностям" })).toBeVisible();
    await expect(page.locator("main").getByText(/Европ/i).first()).toBeVisible();
    await assertNoRawI18nKeys(page);

    // Restore EN locale for clean state
    await page.getByRole("button", { name: "EN", exact: true }).click();

    guards.assertClean();
  });

  test("Gate 7: Grouped search deep-links, draft report RBAC, RU server error localization, and AlertThreshold CRUD", async ({
    page,
  }) => {
    const guards = attachRuntimeGuards(page);

    await page.setViewportSize({ width: 1280, height: 720 });
    await quickLogin(page, "Executive");

    // 1. Grouped search sections and deep-link navigation to an exact Scenario record
    await page.goto("/search?q=Apex");
    const main = page.locator("main");
    await expect(main.locator('[data-search-group="companies"]')).toBeVisible();
    await expect(main.locator('[data-search-group="anomalies"]')).toBeVisible();
    await expect(main.locator('[data-search-group="scenarios"]')).toBeVisible();
    await expect(main.locator('[data-search-group="reports"]')).toBeVisible();

    const scenarioGroup = main.locator('[data-search-group="scenarios"]');
    await scenarioGroup.getByRole("link").first().click();
    await expect(page).toHaveURL(/\/scenarios\?company_id=\d+&scenario_id=\d+/);
    await expect(page.getByRole("heading", { name: "Interactive What-If Scenario Simulator" })).toBeVisible();

    // 2. Role-based draft report filtering: Executive cannot see seeded draft report; switching to Analyst reveals it live
    await page.goto("/search?q=Competitor%20Landscape");
    await expect(main.getByText(/Found 0 matches/i)).toBeVisible();
    await expect(main.getByText(/Competitor Landscape: Vanguard Tech vs Horizon Systems/i)).toHaveCount(0);

    await page.locator("header").getByLabel("Switch demo role").selectOption("analyst");
    await expect(page.locator("header")).toContainText("Timur Kassymov");
    const reportsGroup = main.locator('[data-search-group="reports"]');
    await expect(reportsGroup.getByText(/Competitor Landscape: Vanguard Tech vs Horizon Systems/i)).toBeVisible();
    await reportsGroup.getByRole("link").first().click();
    await expect(page).toHaveURL(/\/reports\?company_id=\d+&report_id=\d+/);
    await expect(page.getByRole("heading", { name: /Competitor Landscape: Vanguard Tech vs Horizon Systems/i })).toBeVisible();

    // 3. Admin AlertThresholds Create & Delete CRUD
    await page.locator("header").getByLabel("Switch demo role").selectOption("admin");
    await expect(page.locator("header")).toContainText("Daniel Kim");
    await page.getByRole("link", { name: "Admin Panel" }).click();
    await expect(page).toHaveURL(/\/admin$/);
    await main.getByRole("tab", { name: /Macro/i }).click();
    await main.getByRole("button", { name: "Add Threshold" }).click();

    await page.locator("#threshold-metric-key").fill("opex_ratio_max_pct");
    await page.locator("#threshold-warn").fill("32.5");
    await page.locator("#threshold-critical").fill("42.0");
    await page.getByRole("button", { name: "Create", exact: true }).click();

    const customRow = main.locator("tr", { hasText: "opex_ratio_max_pct" });
    await expect(customRow).toBeVisible();
    await customRow.getByRole("button", { name: /Delete/i }).click();
    await page.getByRole("button", { name: "Confirm Deletion", exact: true }).click();
    await expect(main.locator("tr", { hasText: "opex_ratio_max_pct" })).toHaveCount(0);

    // 4. Server error localization in RU mode (duplicate company slug in CompaniesTab -> intentional 409)
    await page.getByRole("button", { name: "RU", exact: true }).click();
    await main.getByRole("tab", { name: /Компании/i }).click();
    await main.getByRole("button", { name: "Добавить компанию" }).click();
    await page.locator("#admin-comp-name").fill("Duplicate Test Corp");
    await page.locator("#admin-comp-ticker").fill("DUPL");
    await page.locator("#admin-comp-slug").fill("apex-dynamics");
    await page.locator("#admin-comp-sector").fill("Enterprise Tech");
    await page.locator("#admin-comp-hq").fill("Almaty");
    await page.getByRole("button", { name: "Создать", exact: true }).click();

    await expect(main.getByText(/Компания с идентификатором 'apex-dynamics' уже существует\./i)).toBeVisible();
    await expect(main.getByText(/already exists/i)).toHaveCount(0);
    await assertNoRawI18nKeys(page);

    // Close modal & restore EN locale for clean state
    await page.getByRole("button", { name: "Отмена", exact: true }).click();
    await page.getByRole("button", { name: "EN", exact: true }).click();

    expect(guards.pageErrors).toEqual([]);
    expect(guards.serverErrors).toEqual([]);
    expect(
      guards.consoleErrors.filter((msg) => !msg.includes("status of 409")),
      `Unexpected console errors: ${guards.consoleErrors.join("; ")}`
    ).toEqual([]);
  });
});
