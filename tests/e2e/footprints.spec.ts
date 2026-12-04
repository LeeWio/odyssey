import { expect, test, type Page } from "@playwright/test";
import { Home } from "../../messages/home/en.json";

test.use({ launchOptions: { args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] } });

async function prepare(page: Page) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/api/v1/**", (route) =>
    route.fulfill({ status: 503, json: { message: "Unavailable" } })
  );
  await page.route("https://tiles.openfreemap.org/**", (route) =>
    route.fulfill({
      json: {
        version: 8,
        sources: {},
        layers: [
          { id: "background", type: "background", paint: { "background-color": "#e2e7e8" } },
        ],
      },
    })
  );
}

for (const width of [390, 1440]) {
  test(`home footprints map renders at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await prepare(page);
    await page.goto("/");
    const section = page.locator("#footprints-showcase");
    const map = section.locator('[data-slot="map"]');
    await expect(map).toHaveCount(0);
    const mapFrame = section.getByTestId("footprints-map-frame");
    const placeholderHeight = (await mapFrame.boundingBox())?.height;
    await mapFrame.scrollIntoViewIfNeeded();
    await expect(map).toHaveAttribute("data-loaded", "true", { timeout: 30_000 });
    await expect(section.getByRole("heading", { name: Home.footprints.title })).toBeVisible();
    await expect(section.getByText(Home.footprints.description, { exact: true })).toBeVisible();
    await expect(section.getByText("Footprints", { exact: true }).first()).toBeVisible();
    await expect(section.getByRole("link", { name: Home.footprints.title })).toHaveAttribute(
      "href",
      "/footprints"
    );
    await expect(section.getByRole("link")).toHaveCount(1);
    await expect(section.getByText("Open the atlas", { exact: true })).toHaveCount(0);
    expect((await mapFrame.boundingBox())?.height).toBe(placeholderHeight);
    await expect(mapFrame.getByText("Hubei")).toBeVisible();
    const overlay = section.getByTestId("footprints-map-overlay");
    const summary = section.getByTestId("footprints-mobile-summary");
    if (width < 1024) {
      await expect(overlay).toBeHidden();
      await expect(summary).toBeVisible();
      await expect(summary.getByText("Places")).toBeVisible();
      await expect(summary.getByText("Latest")).toBeVisible();
      await expect(summary.getByText("Years")).toBeVisible();
      await expect(summary.locator("strong")).toHaveText(["9", "6", "2026"]);
      await expect(summary.getByText("Plains this year")).toBeVisible();
      await expect(summary.getByText("Henan · 2026")).toBeVisible();
      const mapBox = await mapFrame.boundingBox();
      const summaryBox = await summary.boundingBox();
      expect(mapBox).toBeTruthy();
      expect(summaryBox).toBeTruthy();
      expect(summaryBox!.y).toBeGreaterThanOrEqual(mapBox!.y + mapBox!.height - 1);
      expect(summaryBox!.height).toBeLessThan(180);
    } else {
      await expect(overlay).toBeVisible();
      await expect(summary).toBeHidden();
      await expect(overlay.getByText("Places kept on the map")).toBeVisible();
      await expect(overlay.getByText("Latest")).toBeVisible();
      await expect(overlay.getByText("Years")).toBeVisible();
      await expect(overlay.locator("strong")).toHaveText(["9", "6", "2026"]);
      await expect(overlay.getByText("Plains this year")).toBeVisible();
      await expect(overlay.getByText("Henan · 2026")).toBeVisible();
      const mapBox = await mapFrame.boundingBox();
      const overlayBox = await overlay.boundingBox();
      expect(mapBox).toBeTruthy();
      expect(overlayBox).toBeTruthy();
      expect(overlayBox!.width / mapBox!.width).toBeLessThan(0.35);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true
    );
  });
}

test("timeline, popup and year selection stay in sync", async ({ page }) => {
  await prepare(page);
  await page.goto("/footprints");
  await expect(page.locator('[data-slot="map"]')).toHaveAttribute("data-loaded", "true", {
    timeout: 30_000,
  });
  await expect
    .poll(async () => {
      const worker = page.workers().find((candidate) => {
        const url = new URL(candidate.url());
        return (
          url.origin === new URL(page.url()).origin &&
          url.pathname.endsWith("/maplibre-gl-worker.mjs")
        );
      });
      return worker && worker.evaluate(() => "worker" in self);
    })
    .toBe(true);
  const entry = page.getByRole("button", { name: "Read memory from Shenzhen" });
  await entry.click();
  await expect(entry).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByLabel("Selected travel memory")).toContainText("Shenzhen");
  const popup = page.locator('[data-slot="map-popup"]');
  await expect(popup).toContainText("A city rewriting itself");
  await expect(popup).toContainText("Shenzhen");
  await expect(popup).toContainText(
    "Glass, pace, and a skyline that keeps changing between visits."
  );
  await page.getByRole("button", { name: "Close popup" }).click();
  await expect(page.locator('[data-slot="map-popup"]')).toHaveCount(0);
  await expect(entry).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByLabel("Selected travel memory")).toContainText("A city rewriting itself");
  await page.getByRole("tab", { name: "2024", exact: true }).click();
  await expect(page.getByRole("button", { name: /^Read memory from/ })).toHaveCount(2);
  await expect(page.getByRole("button", { name: "Read memory from Chongqing" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Read memory from Hunan" })).toBeVisible();
  await page.getByRole("tab", { name: "All years", exact: true }).click();
  await expect(page.getByRole("button", { name: /^Read memory from/ })).toHaveCount(9);
});
