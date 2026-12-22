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

async function assertNoHorizontalOverflow(page: Page, contextLabel: string): Promise<void> {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    overflow: document.documentElement.scrollWidth - window.innerWidth,
  }));
  expect(
    metrics.overflow,
    `Horizontal overflow (${metrics.overflow}px: scrollWidth=${metrics.scrollWidth}, innerWidth=${metrics.innerWidth}) on ${contextLabel}`
  ).toBeLessThanOrEqual(1);
}

async function assertNoRawI18nKeys(page: Page): Promise<void> {
  const bodyText = await page.locator("body").innerText();
  const leaked = bodyText.match(
    /\b(?:common|dashboard|competitors|anomalies|reports|forecasts|scenarios|advisor|search|admin)\.[a-z][a-zA-Z0-9_.]+\b/g
  );
  expect(leaked ?? [], `Raw i18n keys leaked into DOM: ${JSON.stringify(leaked)}`).toEqual([]);
}

async function loginAsAdmin(page: Page, locale: "en" | "ru"): Promise<void> {
  await page.goto("/login");
  await page.getByRole("button", { name: locale.toUpperCase(), exact: true }).click();
  await assertNoHorizontalOverflow(page, `/login (${locale})`);
  const btnPattern = locale === "ru" ? /Войти как Администратор/i : /Enter as .*Admin/i;
  await page.getByRole("button", { name: btnPattern }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
}

const ROUTES_TO_AUDIT = [
  "/dashboard",
  "/competitors",
  "/anomalies",
  "/forecasts",
  "/scenarios",
  "/advisor",
  "/reports",
  "/search?q=Apex",
  "/admin",
] as const;

const MOBILE_VIEWPORTS = [
  { label: "320x568", width: 320, height: 568 },
  { label: "375x667", width: 375, height: 667 },
  { label: "390x844", width: 390, height: 844 },
  { label: "768x1024", width: 768, height: 1024 },
] as const;

test.describe("StratOS Mobile & Tablet Responsive Verification (MWP-05)", () => {
  test("RU locale: zero horizontal overflow, readable company selector, and wide Recharts plot areas across 320/375/390/768", async ({
    page,
  }) => {
    const guards = attachRuntimeGuards(page);

    await page.setViewportSize({ width: 375, height: 667 });
    await loginAsAdmin(page, "ru");

    for (const vp of MOBILE_VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });

      for (const route of ROUTES_TO_AUDIT) {
        await page.goto(route);
        await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
        await page.waitForTimeout(250);

        const label = `${vp.label} ${route} (RU)`;
        await assertNoHorizontalOverflow(page, label);
        await assertNoRawI18nKeys(page);

        // Active Company selector must never be crushed to 18px/38px
        const companySelect = page.locator("header").getByLabel("Активная компания");
        await expect(companySelect).toBeVisible();
        const selectBox = await companySelect.boundingBox();
        expect(selectBox?.width ?? 0, `Company select width on ${label}`).toBeGreaterThanOrEqual(140);

        // Check Recharts cartesian plot area width on chart routes
        if (route === "/dashboard" || route === "/competitors" || route === "/forecasts" || route === "/scenarios") {
          const gridWidths = await page.evaluate(() =>
            Array.from(document.querySelectorAll(".recharts-cartesian-grid"))
              .map((el) => Math.round(el.getBoundingClientRect().width))
              .filter((w) => w > 0)
          );
          expect(gridWidths.length, `Expected charts on ${label}`).toBeGreaterThan(0);
          for (const plotW of gridWidths) {
            expect(plotW, `Crushed Recharts plot width (${plotW}px) on ${label}`).toBeGreaterThanOrEqual(130);
          }
        }

        // Advisor question input must never be crushed to 48px
        if (route === "/advisor") {
          const askInput = page.locator("main form input").first();
          await expect(askInput).toBeVisible();
          const inputBox = await askInput.boundingBox();
          expect(inputBox?.width ?? 0, `Advisor input width on ${label}`).toBeGreaterThanOrEqual(200);
        }
      }
    }

    guards.assertClean();
  });

  test("EN locale + mobile drawer, TriageDialog & AdminModal fit cleanly within 320x568 and 375x667 viewports", async ({
    page,
  }) => {
    const guards = attachRuntimeGuards(page);

    await page.setViewportSize({ width: 375, height: 667 });
    await loginAsAdmin(page, "en");

    // 1. Mobile/tablet navigation drawer open, quick search visible, Escape closes
    const header = page.locator("header");
    await expect(header.getByRole("button", { name: /Sign out/i })).toBeVisible();
    await expect(header.getByLabel("Switch demo role")).toBeVisible();
    await header.getByRole("button", { name: /Open navigation menu/i }).click();
    const drawer = page.getByRole("dialog", { name: /Navigation/i });
    await expect(drawer).toBeVisible();
    await expect(drawer.getByPlaceholder(/Search companies/i)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(drawer).toHaveCount(0);

    // 2. Verify EN zero overflow on key problem routes at 320x568 and 375x667
    for (const vp of [
      { label: "320x568", width: 320, height: 568 },
      { label: "375x667", width: 375, height: 667 },
    ]) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const route of ["/dashboard", "/competitors", "/forecasts", "/scenarios", "/reports", "/search?q=Apex"]) {
        await page.goto(route);
        await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
        await page.waitForTimeout(200);
        await assertNoHorizontalOverflow(page, `${vp.label} ${route} (EN)`);
      }

      // 3. TriageDialog on /anomalies must fit strictly inside viewport with reachable footer
      await page.goto("/anomalies");
      await page.locator("main button", { hasText: /Triage/i }).first().click();
      const triageDialog = page.locator('[role="dialog"] > div').first();
      await expect(triageDialog).toBeVisible();
      const triageRect = await triageDialog.boundingBox();
      expect(triageRect?.y ?? -1, `TriageDialog top on ${vp.label}`).toBeGreaterThanOrEqual(0);
      expect(
        (triageRect?.y ?? 0) + (triageRect?.height ?? 0),
        `TriageDialog bottom on ${vp.label}`
      ).toBeLessThanOrEqual(vp.height + 1);
      await expect(page.getByRole("button", { name: /Save Triage/i })).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.locator('[role="dialog"]')).toHaveCount(0);

      // 4. Admin tabs & AdminModal must render cleanly with zero overflow on mobile
      await page.goto("/admin");
      for (const tabRegex of [/Users/i, /Companies/i, /Macro/i, /Audit/i]) {
        await page.locator("main").getByRole("tab", { name: tabRegex }).click();
        await page.waitForTimeout(150);
        await assertNoHorizontalOverflow(page, `${vp.label} /admin ${tabRegex}`);
      }

      await page.locator("main").getByRole("tab", { name: /Users/i }).click();
      await page.locator("main").getByRole("button", { name: /Add User/i }).click();
      const adminModal = page.locator('[role="dialog"] > div').first();
      await expect(adminModal).toBeVisible();
      const modalRect = await adminModal.boundingBox();
      expect(modalRect?.y ?? -1, `AdminModal top on ${vp.label}`).toBeGreaterThanOrEqual(0);
      expect(
        (modalRect?.y ?? 0) + (modalRect?.height ?? 0),
        `AdminModal bottom on ${vp.label}`
      ).toBeLessThanOrEqual(vp.height + 1);
      await page.keyboard.press("Escape");
      await expect(page.locator('[role="dialog"]')).toHaveCount(0);
    }

    // 5. Tablet 768x1024 uses drawer (sidebar hidden until lg:1024px) with full company selector width
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto("/dashboard");
    await expect(header.getByRole("button", { name: /Open navigation menu/i })).toBeVisible();
    const tabletCompanyBox = await header.getByLabel("Active Company").boundingBox();
    expect(tabletCompanyBox?.width ?? 0).toBeGreaterThanOrEqual(160);
    await assertNoHorizontalOverflow(page, "768x1024 /dashboard (EN)");

    guards.assertClean();
  });
});
