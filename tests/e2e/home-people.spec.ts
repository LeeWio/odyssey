import { expect, test } from "@playwright/test";

test("people cards rise in waves, respond to the pointer and fold on reverse scroll", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const section = page.locator("#people");
  const grid = section.locator("[data-people-gallery]");
  const cards = grid.locator('[data-slot="card"]');
  await expect(cards).toHaveCount(6);
  const scrollTo = (top: number) =>
    grid.evaluate(
      (node, y) =>
        window.scrollBy({ top: node.getBoundingClientRect().top - y, behavior: "instant" }),
      top
    );
  const rise = () => grid.evaluate((node) => parseFloat(node.style.getPropertyValue("--rise")));

  await scrollTo(550);
  await expect.poll(rise).toBeGreaterThan(0.1);
  await expect.poll(rise).toBeLessThan(0.4);
  await expect(cards.last()).toHaveCSS("filter", "brightness(0.5)");
  await expect(cards.first()).not.toHaveCSS("filter", "brightness(0.5)");

  // Playwright's hover can scroll a tilted card into view and change the spring target.
  // Aim at the resting layout after earlier homepage content has finished shifting.
  const last = cards.last();
  await expect
    .poll(async () => {
      await scrollTo(-220);
      return rise();
    })
    .toBeGreaterThan(0.99);
  const point = await last.evaluate((card: HTMLElement) => {
    const bounds = card.parentElement!.getBoundingClientRect();
    return { x: bounds.left + card.offsetLeft + 40, y: bounds.top + card.offsetTop + 40 };
  });
  await page.mouse.move(point.x, point.y);
  await expect
    .poll(() => last.evaluate((node) => new DOMMatrix(getComputedStyle(node).transform).m13))
    .toBeGreaterThan(0.05);
  await page.mouse.move(0, 0);

  await scrollTo(900);
  await expect.poll(rise).toBeLessThan(0.01);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(cards.first()).toHaveCSS("transform", "none");
  await expect(last).toHaveCSS("filter", "none");
});

test.describe("people gallery", () => {
  test.use({ locale: "zh-CN" });

  test("shows six portraits in a localized, responsive grid", async ({ page }, testInfo) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/", { waitUntil: "domcontentloaded" });
    const section = page.getByRole("region", { name: /here’s to the crazy ones/i });
    const gallery = section.locator("[data-people-gallery]");
    await gallery.scrollIntoViewIfNeeded();
    const photos = section.getByRole("img");
    await expect(photos).toHaveCount(6);
    await expect
      .poll(() =>
        photos.evaluateAll((images) =>
          images.every((img) => img instanceof HTMLImageElement && img.naturalWidth > 0 && img.alt)
        )
      )
      .toBe(true);
    for (const width of [390, 768, 823, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      const geometry = await photos.evaluateAll((images) => {
        const boxes = images.map((img) => img.getBoundingClientRect());
        return {
          cardWidth: boxes[0].width,
          columns: new Set(boxes.map((box) => box.left)).size,
          fits: boxes.every(
            (box) =>
              box.left >= 0 &&
              box.right <= innerWidth &&
              Math.abs(box.width / box.height - 0.8) < 0.01
          ),
        };
      });
      const columns = width < 768 ? 2 : 3;
      const contentWidth = Math.min(width, 1080) - (width < 768 ? 40 : 64);
      const gap = width < 768 ? 16 : 20;
      expect(geometry.columns).toBe(columns);
      expect(geometry.fits).toBe(true);
      expect(geometry.cardWidth).toBeCloseTo((contentWidth - gap * (columns - 1)) / columns, 1);
      if (width === 390 || width === 1440) {
        await page.setViewportSize({ width, height: 1500 });
        await gallery.evaluate((node) =>
          node.scrollIntoView({ behavior: "instant", block: "center" })
        );
        await gallery.screenshot({ path: testInfo.outputPath(`people-${width}.png`) });
      }
    }
  });
});

test("all portrait cards keep the active theme’s default Card appearance", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const section = page.locator("#people");
  await expect(section.locator('[data-slot="card"]')).toHaveCount(15);
  // Wait for ThemeRootSync before overriding the root for each visual comparison.
  await page.waitForFunction(() => document.cookie.includes("odyssey_theme_mode="));
  await page.evaluate(() => document.fonts.ready);

  for (const [theme, width] of [
    ["glass-dark", 1440],
    ["glass-light", 390],
    ["mouve-light", 768],
    ["mouve-dark", 390],
    ["brutalism-light", 1024],
    ["brutalism-dark", 390],
  ] as const) {
    await page.setViewportSize({ width, height: 844 });
    await page.evaluate((theme) => {
      document.documentElement.dataset.theme = theme;
      document.documentElement.classList.toggle("dark", theme.endsWith("-dark"));
      document.documentElement.classList.toggle("light", theme.endsWith("-light"));
    }, theme);
    // Allow any active theme transitions to settle before comparing computed styles.
    const readAppearance = () =>
      section.evaluate((node) => {
        // Compare against HeroUI itself so changes to the theme need no new pixel baselines.
        const reference = document.createElement("div");
        reference.className = "card card--default";
        node.append(reference);
        const appearance = (element: Element) => {
          const style = getComputedStyle(element);
          return [
            style.borderRadius,
            style.boxShadow,
            style.padding,
            style.border,
            style.backgroundColor,
          ].join("|");
        };
        const expected = appearance(reference);
        reference.remove();
        const title = node.querySelector("h2")!;
        return {
          theme: document.documentElement.dataset.theme,
          matches: Array.from(node.querySelectorAll('[data-slot="card"]')).every(
            (card) => appearance(card) === expected
          ),
          lines: Math.round(title.offsetHeight / parseFloat(getComputedStyle(title).lineHeight)),
        };
      });
    await expect
      .poll(readAppearance, { message: theme })
      .toEqual({ theme, matches: true, lines: width < 640 ? 4 : 3 });
  }
});

test("the English print story keeps the full copy and follows forward and reverse scrolling", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const quote = page.locator("#people blockquote");
  const track = quote.locator("[data-people-story]");
  const stage = track.locator("[data-scene]");
  await expect(quote).toHaveAttribute("lang", "en");
  await expect(stage).toHaveCount(1);
  const text = await quote.locator("h2, p").allTextContents();
  expect(text.join(" ").replace(/\s+/g, " ").trim()).toBe(
    "Here’s to the crazy ones. The misfits. The rebels. The troublemakers. The round pegs in the square holes. The ones who see things differently. They’re not fond of rules, and they have no respect for the status quo. You can quote them, disagree with them, glorify or vilify them. About the only thing you can’t do is ignore them. Because they change things. They push the human race forward. And while some see them as the crazy ones, we see genius. Because the people who are crazy enough to think they can change the world, are the ones who do."
  );
  await page.evaluate(() => document.fonts.ready);
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
    { width: 320, height: 600 },
  ]) {
    await page.setViewportSize(viewport);
    for (const index of [0, 1, 2, 3, 4, 5, 2, 0]) {
      await track.evaluate(
        (node, i) =>
          window.scrollBy({
            top:
              node.getBoundingClientRect().top +
              ((node.getBoundingClientRect().height - innerHeight) * i) / 5,
            behavior: "instant",
          }),
        index
      );
      await expect(stage).toHaveAttribute("data-scene", String(index + 1));
      const caption = stage.locator("p").nth(index);
      await expect(caption).toHaveCSS("opacity", "1");
      await expect(caption.locator("[data-line]").last()).toHaveCSS("opacity", "1");
      await expect(caption).toBeInViewport({ ratio: 1 });
      const fits = await caption.locator("[data-line]").evaluateAll((lines) =>
        lines.every((line) => {
          const bounds = line.getBoundingClientRect();
          const font = parseFloat(getComputedStyle(line).fontSize);
          return (
            bounds.height >= font &&
            bounds.height < font * 1.3 &&
            line.scrollWidth <= line.clientWidth + 1
          );
        })
      );
      expect(fits).toBe(true);
    }
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(stage).toHaveCount(6);
  await expect(stage.first()).toHaveCSS("position", "static");
  await expect(stage.last().locator("p")).toContainText("we see genius.");
});

test("print cuts settle after rapid reversals and the long quote gets extra reading room", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/#people", { waitUntil: "domcontentloaded" });
  const track = page.locator("[data-people-story]");
  const stage = track.locator("[data-scene]");
  await expect(stage).toHaveCount(1);
  await page.evaluate(() => document.fonts.ready);
  const scroll = (progress: number) =>
    track.evaluate((node, progress) => {
      window.scrollBy({
        top: node.getBoundingClientRect().top + (node.clientHeight - innerHeight) * progress,
        behavior: "instant",
      });
    }, progress);
  for (const [progress, scene] of [
    [0.2, 2],
    [0.4, 3],
    [0.2, 2],
    [0.47, 4],
    [0.71, 4],
    [0.8, 5],
    [0.6, 4],
  ]) {
    await scroll(progress);
    await expect(stage).toHaveAttribute("data-scene", String(scene));
  }
  await expect(stage.locator("[data-caption]").nth(3).locator("[data-line]")).toHaveCSS(
    "opacity",
    "1"
  );
  await expect
    .poll(() =>
      stage
        .locator("[data-caption]")
        .evaluateAll((nodes) => nodes.map((node) => getComputedStyle(node).opacity))
    )
    .toEqual(["0", "0", "0", "1", "0", "0"]);
  await scroll(1);
  await expect(stage).toHaveAttribute("data-scene", "6");
  await expect(stage.locator("[data-fill]")).toHaveCSS("transform", "matrix(1, 0, 0, 1, 0, 0)");
  const ending = page.locator("[data-finale]");
  await ending.evaluate((node) => node.scrollIntoView({ block: "center", behavior: "instant" }));
  await expect(ending.locator("[data-ending-line]").last()).toHaveCSS("opacity", "1");
});
