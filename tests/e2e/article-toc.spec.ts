import { expect, test, type Page } from "@playwright/test";

test.use({ locale: "en-US" });

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
});

async function openArticle(page: Page) {
  await page.goto("/test/rich-text?outline=1");
  await expect(page.locator('.ProseMirror[contenteditable="false"] h2')).toHaveCount(6);
  await expect(page.getByRole("button", { name: "On this page" })).toBeVisible();
  await expect(page.getByRole("dialog", { name: "On this page" })).toHaveCount(0);
}

async function openOutline(page: Page) {
  await page.getByRole("button", { name: "On this page" }).click();
  const dialog = page.getByRole("dialog", { name: "On this page" });
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('[data-slot="close-button"]')).toHaveCount(0);
  await expect(dialog.locator('[data-slot="sheet-handle"]')).toBeFocused();
  return dialog;
}

for (const width of [390, 1280, 1440]) {
  test(`opens the outline from the action bar at ${width}px`, async ({ page }, testInfo) => {
    if (width === 1280) await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.setViewportSize({ width, height: 900 });
    await openArticle(page);
    const editor = page.locator('.ProseMirror[contenteditable="false"]');
    const target = editor.locator("h2").filter({ hasText: /^Section 4$/ });
    const headingTop = await target.evaluate(
      (heading) => heading.getBoundingClientRect().top + window.scrollY
    );
    await page.evaluate((top) => window.scrollTo(0, top + 120), headingTop);
    await expect(page.getByRole("button", { name: "On this page" })).toBeHidden();
    await page.evaluate((top) => window.scrollTo(0, top - 80), headingTop);
    const list = await openOutline(page);
    await expect(list.getByRole("button", { name: "Section 4", exact: true })).toHaveAttribute(
      "aria-current",
      "location"
    );
    await page.keyboard.press("Escape");
    await expect(list).toBeHidden();
    await page.evaluate(() => window.scrollTo(0, 0));
    await openOutline(page);
    await list.getByRole("button", { name: "Section 4", exact: true }).click();
    await expect(page.getByRole("dialog", { name: "On this page" })).toBeHidden();
    await expect
      .poll(() => target.evaluate((element) => Math.round(element.getBoundingClientRect().top)), {
        timeout: 3000,
      })
      .toBe(112);
    const id = await target.getAttribute("data-toc-id");
    expect(new URL(page.url()).hash).toBe(`#${id}`);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true
    );
    await page.screenshot({ path: testInfo.outputPath(`article-toc-${width}.png`) });
  });
}

test("the article outline grip supports keyboard dismissal", async ({ page }) => {
  await openArticle(page);
  const dialog = await openOutline(page);
  await page.keyboard.press("Space");
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("button", { name: "On this page" })).toBeFocused();
});

test("previews one chapter without moving the article and follows the next section", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 780 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await openArticle(page);
  const dialog = await openOutline(page);
  const toggle = (n: number) => dialog.getByRole("button", { name: "Subsections of Section " + n });
  const topic = (name: string) => dialog.getByRole("button", { name, exact: true });
  await expect(toggle(1)).toHaveAttribute("aria-expanded", "true");
  const before = await page.evaluate(() => scrollY);
  await toggle(2).click();
  await expect(toggle(1)).toHaveAttribute("aria-expanded", "false");
  await expect(toggle(2)).toHaveAttribute("aria-expanded", "true");
  await expect(topic("Topic 2.1")).toBeInViewport();
  expect(await page.evaluate(() => scrollY)).toBe(before);
  await toggle(2).press("Space");
  await expect(toggle(2)).toHaveAttribute("aria-expanded", "false");
  const heading = page.locator(".ProseMirror h3").filter({ hasText: "Topic 5.2" });
  await heading.evaluate((el) => window.scrollTo(0, scrollY + el.getBoundingClientRect().top - 80));
  await expect(toggle(5)).toHaveAttribute("aria-expanded", "true");
  await expect(topic("Topic 5.2")).toHaveAttribute("aria-current", "location");
  await expect(topic("Topic 5.2")).toBeInViewport({ ratio: 0.95 });
  await topic("Topic 5.1").press("Enter");
  await expect(dialog).toBeHidden();
  const target = page.locator(".ProseMirror h3").filter({ hasText: "Topic 5.1" });
  await expect
    .poll(() => target.evaluate((el) => Math.round(el.getBoundingClientRect().top)))
    .toBe(112);
  expect(new URL(page.url()).hash).toBe("#" + (await target.getAttribute("data-toc-id")));
});

test("the chapter, current section and marker use the theme accent", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 664 });
  await openArticle(page);
  const dialog = await openOutline(page);
  await page
    .locator(".ProseMirror h3")
    .first()
    .evaluate((el) => window.scrollTo(0, scrollY + el.getBoundingClientRect().top - 80));
  await expect(dialog.getByRole("button", { name: "Topic 1.1" })).toHaveAttribute(
    "aria-current",
    "location"
  );
  for (const variant of ["glass", "mouve", "brutalism"]) {
    for (const mode of ["light", "dark"]) {
      await page.evaluate(
        ({ variant, mode }) => {
          localStorage.setItem("odyssey_theme_variant", variant);
          window.dispatchEvent(new CustomEvent("odyssey-theme-change", { detail: { variant } }));
          window.dispatchEvent(
            new StorageEvent("storage", { key: "odyssey_theme_mode", newValue: mode })
          );
        },
        { variant, mode }
      );
      await expect(page.locator("html")).toHaveAttribute("data-theme", variant + "-" + mode);
      await expect
        .poll(() =>
          dialog.evaluate((el) => {
            const reference = document.createElement("span");
            reference.style.color = "var(--accent)";
            el.append(reference);
            const accent = getComputedStyle(reference).color;
            reference.remove();
            const chapter = el.querySelector('[data-slot="disclosure"][data-expanded="true"]');
            const current = chapter?.querySelector('[aria-current="location"]');
            const marker = current?.previousElementSibling;
            const label = chapter?.querySelector("button span");
            return !!(
              label &&
              current?.firstElementChild &&
              marker &&
              getComputedStyle(label).color === accent &&
              getComputedStyle(current.firstElementChild).color === accent &&
              getComputedStyle(marker).backgroundColor === accent
            );
          })
        )
        .toBe(true);
    }
  }
});
