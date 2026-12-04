import { expect, test, type Page } from "@playwright/test";

// Same policy the server sends for /api/apps/ (EMBEDDED_APP_CSP).
const APP_CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' data: blob:; worker-src 'self' blob:; frame-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'self'; form-action 'self'";
const STUB = `<!doctype html><html><body style="margin:0;font:16px sans-serif;background:#123;color:#fff"><main style="padding:24px"><h1>Stub editor</h1><p id="state">ready</p></main></body></html>`;

async function mockShell(page: Page, options: { appDown?: boolean } = {}) {
  await page.addInitScript(() => {
    localStorage.setItem("claudex-ui-locale", "ko");
    class SilentEventSource { constructor(public url: string) {} addEventListener() {} close() {} }
    Object.defineProperty(globalThis, "EventSource", { value: SilentEventSource, configurable: true });
  });
  await page.route("**/api/**", async route => {
    const url = new URL(route.request().url()), pathname = url.pathname;
    const json = (value: unknown) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(value) });
    if (pathname.startsWith("/api/apps/demo")) {
      if (options.appDown) return route.fulfill({ status: 502, contentType: "application/json", body: JSON.stringify({ error: "down" }) });
      return route.fulfill({ status: 200, contentType: "text/html; charset=utf-8", headers: { "content-security-policy": APP_CSP }, body: route.request().method() === "HEAD" ? "" : STUB });
    }
    if (pathname === "/api/embedded-apps") return json({ apps: [{ id: "demo", title: "Demo", icon: "sparkles", path: "/api/apps/demo/" }] });
    if (pathname === "/api/system-settings/locale") return json({ locale: "ko", saved: true, existingInstallation: true, updatedAt: new Date().toISOString() });
    if (pathname === "/api/tasks") return json({ tasks: [], partial: false, warnings: [] });
    if (pathname === "/api/projects") return json({ projects: [] });
    if (pathname === "/api/hosts") return json({ hosts: [] });
    if (pathname === "/api/workspaces") return json({ workspaces: [] });
    if (pathname === "/api/collaborations") return json({ collaborations: [] });
    if (pathname === "/api/providers/codex/models") return json({ catalog: { models: [], permissions: [] } });
    if (pathname === "/api/providers/claude/permissions") return json({ models: [], permissions: [], efforts: [], catalog: { models: [], stale: false } });
    if (pathname === "/api/provider-connections" || pathname === "/api/provider-connections/attempts") return json({ accounts: [], attempts: [] });
    if (pathname === "/api/quota") return json({ claude: {}, codex: {}, fetchedAt: new Date().toISOString() });
    if (pathname === "/api/emotion") return json({ state: {}, codexState: {}, outfits: [], assets: [], mode: "catch" });
    if (pathname === "/api/push") return json({ preferences: {}, publicKey: "" });
    if (pathname.startsWith("/api/system-settings/")) return json({ settings: null, candidates: { claude: [], codex: [] } });
    return json({});
  });
}


for (const scheme of ["dark", "light"] as const) {
  test(`registered app opens beside the shell (${scheme})`, async ({ page }, testInfo) => {
    await page.emulateMedia({ colorScheme: scheme });
    await mockShell(page);
    await page.goto("/");
    const tab = page.getByRole("button", { name: "Demo", exact: true }).first();
    await expect(tab).toBeVisible();
    await tab.click();
    const viewer = page.locator("dialog.viewer-dialog");
    await expect(viewer.getByRole("heading", { name: "Demo" })).toBeVisible();
    const frame = page.frameLocator('iframe[title="Demo 앱 화면"]');
    await expect(frame.locator("#state")).toHaveText("ready");
    await expect(viewer).toHaveClass(/layout-window/);
    await page.screenshot({ path: testInfo.outputPath(`${scheme}-window.png`) });

    if ((page.viewportSize()?.width ?? 0) <= 760) {
      // Phones get the app full screen without split controls.
      await expect(viewer.locator(".viewer-layout-controls")).toBeHidden();
      await expect(viewer.getByRole("button", { name: "대화상자 닫기", exact: true })).toBeInViewport();
      await viewer.getByRole("button", { name: "대화상자 닫기", exact: true }).click();
      await expect(page.locator("dialog.viewer-dialog")).toHaveCount(0);
      return;
    }
    await viewer.getByRole("button", { name: "좌우 반반", exact: true }).click();
    await expect(viewer).toHaveClass(/layout-columns/);
    await expect(page.locator(".shell")).toHaveClass(/viewer-columns/);
    await expect(page.locator(".shell")).not.toHaveAttribute("inert", /.*/);
    // Same iframe document survives the layout change.
    await expect(frame.locator("#state")).toHaveText("ready");
    await page.screenshot({ path: testInfo.outputPath(`${scheme}-columns.png`) });

    await viewer.getByRole("button", { name: "대화상자 닫기", exact: true }).click();
    await expect(page.locator("dialog.viewer-dialog")).toHaveCount(0);
    await expect(page.locator(".shell")).not.toHaveClass(/viewer-columns/);
  });
}

test("unreachable app shows a retryable error", async ({ page }) => {
  await mockShell(page, { appDown: true });
  await page.goto("/");
  await page.getByRole("button", { name: "Demo", exact: true }).first().click();
  const alert = page.getByRole("alert");
  await expect(alert).toContainText("Demo에 연결하지 못했습니다");
  await expect(alert.getByRole("button", { name: "다시 시도" })).toBeVisible();
  await expect(page.locator("iframe")).toHaveCount(0);
});
