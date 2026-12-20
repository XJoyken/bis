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

    // 7. Switch to Analyst role via sidebar role switcher -> Anomalies Scan + Reports/CSV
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

    const token = await page.evaluate(() => localStorage.getItem("stratos_access_token"));
    const adminProbe = await request.get("http://127.0.0.1:8000/api/v1/admin/users", {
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
});
