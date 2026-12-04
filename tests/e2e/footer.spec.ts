import { expect, test } from "@playwright/test";

test.use({ locale: "en-US" });

test.beforeEach(async ({ page }) => {
  await page.route("**/api/v1/**", (route) =>
    route.fulfill({ status: 503, json: { message: "Unmocked API request" } })
  );
});

test("opening the footer tears the poster and the pin tears it again from the keyboard", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1600, height: 1040 });
  await page.goto("/newsletter/verify");
  const footer = page.getByRole("contentinfo");
  const artwork = footer.locator("[data-tear-phase]");
  const ridge = artwork.locator("[data-footer-ridge]");

  await expect(artwork).toHaveAttribute("data-tear-phase", "waiting");
  await footer.scrollIntoViewIfNeeded();
  await expect(artwork).toHaveAttribute("data-tear-phase", "intro");
  await expect(artwork).toHaveAttribute("data-tear-phase", "rest");
  const firstTear = (await ridge.getAttribute("d")) ?? "";

  await footer.getByRole("button", { name: "Pull the pin to tear a new edge" }).press("Enter");
  await expect(artwork).toHaveAttribute("data-tear-phase", "repin");
  await expect(artwork).toHaveAttribute("data-tear-phase", "rest");
  await expect(ridge).not.toHaveAttribute("d", firstTear);
});

test.describe("narrow footer with reduced motion", () => {
  test.use({ viewport: { width: 320, height: 700 } });

  test("shows all navigation and supports repinning and theme settings", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/newsletter/verify");
    const footer = page.getByRole("contentinfo");
    await footer.scrollIntoViewIfNeeded();

    const artwork = footer.locator("[data-tear-phase]");
    const ridge = artwork.locator("[data-footer-ridge]");
    await expect(artwork).toHaveAttribute("data-tear-phase", "rest");
    await expect(footer.locator("nav li a")).toHaveCount(6);
    const firstTear = (await ridge.getAttribute("d")) ?? "";

    await footer.getByRole("button", { name: "Pull the pin to tear a new edge" }).press("Enter");
    await expect(ridge).not.toHaveAttribute("d", firstTear);
    await expect(artwork).toHaveAttribute("data-tear-phase", "rest");

    const poster = artwork.locator("[data-footer-poster]");
    const paper = artwork.locator("[data-footer-paper]");
    const pinPaint = footer.locator("[data-footer-pin] radialGradient stop").nth(1);
    const posterFill = await poster.evaluate((element) => getComputedStyle(element).fill);
    const paperFill = await paper.evaluate((element) => getComputedStyle(element).fill);
    const pinColor = await pinPaint.evaluate((element) => getComputedStyle(element).stopColor);
    const repinnedRidge = (await ridge.getAttribute("d")) ?? "";

    const appearance = footer.getByRole("button", { name: "Appearance" });
    await appearance.press("Enter");
    const dialog = page.getByRole("dialog", { name: "Appearance" });
    await expect(dialog).toBeVisible();
    await dialog.getByLabel("Light", { exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "glass-light");
    await expect(poster).not.toHaveCSS("fill", posterFill);
    await expect(paper).not.toHaveCSS("fill", paperFill);
    await expect(pinPaint).not.toHaveCSS("stop-color", pinColor);
    await expect(ridge).toHaveAttribute("d", repinnedRidge);
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(appearance).toBeFocused();

    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    await footer.getByRole("button", { name: "Back to top" }).press("Enter");
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  });
});
