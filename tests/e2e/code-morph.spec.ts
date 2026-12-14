import { expect, test, type Locator, type Page } from "@playwright/test";

const preview = "/test/rich-text?preview=code-morph";
const blockSelector = "[data-code-widget]";
const settings = "Code block settings";
const bubble = (page: Page) => page.getByRole("toolbar", { name: settings, exact: true });
const sourceSelector = "pre[data-code-source]:visible";

async function openEditor(page: Page) {
  await page.goto(preview);
  await expect(page.getByTestId("draft-status")).toHaveText("Editor ready");
}

async function measureSwitch(block: Locator, file: string) {
  const from = (await block.boundingBox())!.height;
  // Sample actual layout frames so an instantaneous resize cannot pass.
  const progress = block.evaluate(
    (element) =>
      new Promise<number[]>((resolve) => {
        const heights: number[] = [];
        const viewport = element.querySelector<HTMLElement>("[data-code-morph-viewport]");
        const start = performance.now();
        const sample = (now: number) => {
          if (viewport?.style.height) heights.push(element.getBoundingClientRect().height);
          if ((heights.length && !viewport?.style.height) || now - start > 3000) {
            resolve(heights);
            return;
          }
          requestAnimationFrame(sample);
        };
        requestAnimationFrame(sample);
      })
  );
  await block.getByRole("radio", { name: file, exact: true }).click();
  const heights = await progress;
  const to = (await block.boundingBox())!.height;
  const min = Math.min(from, to);
  const max = Math.max(from, to);
  expect(heights.some((height) => height > min + 3 && height < max - 3)).toBe(true);
  return to - from;
}

test("moves shared tokens in the adaptive viewport and copies the destination source", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async (value: string) => {
          localStorage.setItem("morph-copy", value);
        },
      },
    })
  );
  await openEditor(page);
  const block = page.locator(blockSelector).first();
  const source = block.locator(sourceSelector);
  const motionLayer = block.locator("[data-code-morph-ghosts]");
  await expect(source.locator("[data-code-token]").first()).toBeVisible();
  await expect(block.getByRole("radio", { name: "Basic", exact: true })).toBeChecked();
  const height = (await block.boundingBox())!.height;
  const resize = measureSwitch(block, "Props");
  await expect(source).toContainText("interface CounterProps");
  await expect(block.locator("[data-code-focus-band]:visible")).toHaveCount(2);
  await expect
    .poll(
      () =>
        motionLayer
          .locator("[data-morph-token]")
          .evaluateAll((nodes) =>
            nodes.some(
              (node) =>
                getComputedStyle(node).transform !== "none" &&
                getComputedStyle(node).transform !== "matrix(1, 0, 0, 1, 0, 0)"
            )
          ),
      { intervals: [10, 15, 20] }
    )
    .toBe(true);
  expect(await resize).toBeGreaterThan(60);
  await block.getByRole("radio", { name: "Animated", exact: true }).click();
  await expect(source).toContainText("motion.button");
  await block.getByRole("button", { name: "Copy code", exact: true }).click();
  const raw = await source.textContent();
  await expect.poll(() => page.evaluate(() => localStorage.getItem("morph-copy"))).toBe(raw);
  await expect(block.locator("[data-code-morph-ghosts]")).toBeEmpty();
  expect(await measureSwitch(block, "Basic")).toBeLessThan(-60);
  expect((await block.boundingBox())!.height).toBeCloseTo(height, 0);
  await expect(block.locator("[data-code-morph-viewport]")).not.toHaveAttribute("style", /height/);
});

test("displays Window and None variants at mobile width and respects reduced motion", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openEditor(page);
  const windows = page.locator('[data-code-chrome="windows"][data-code-frame="solid"]');
  const inset = page.locator('[data-code-chrome="windows"][data-code-frame="inset"]');
  const minimal = page.locator('[data-code-chrome="none"][data-code-frame="inset"]');
  await expect(windows.locator('[data-slot="widget-title"]')).toHaveText("counter.tsx");
  await expect(windows.locator(sourceSelector)).toContainText("interface CounterProps");
  await expect(windows.getByRole("radio")).toHaveCount(0);
  await expect(windows.getByRole("button", { name: "Copy code", exact: true })).toHaveClass(
    /button--sm/
  );
  await expect(inset.locator('[data-slot="widget-title"]')).toHaveText("counter.tsx");
  await expect(minimal.locator('[data-slot="widget-header"]')).toHaveCount(0);
  await expect(minimal.getByRole("button")).toHaveCount(0);
  await expect(minimal.getByRole("radio")).toHaveCount(0);
  const tabs = page.locator(blockSelector).first();
  const shortHeight = (await tabs.boundingBox())!.height;
  await tabs.getByRole("radio", { name: "Props", exact: true }).click();
  await expect(tabs.locator(sourceSelector)).toContainText("interface CounterProps");
  expect((await tabs.boundingBox())!.height).toBeGreaterThan(shortHeight + 60);
  await expect(tabs.locator("[data-code-morph-viewport]")).not.toHaveAttribute("style", /height/);
  expect(
    await tabs
      .locator("[data-morph-token]")
      .evaluateAll((nodes) => nodes.some((node) => node.getAnimations().length))
  ).toBe(false);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("opens settings from the code menu and preserves playback and focus options on reload", async ({
  page,
}) => {
  await openEditor(page);
  const block = page.locator(blockSelector).first();
  await expect(bubble(page)).toBeHidden();
  await block.locator(sourceSelector).click();
  await expect(bubble(page)).toBeVisible();
  await expect
    .poll(async () => {
      const tool = (await bubble(page).boundingBox())!;
      const window = (await block.boundingBox())!;
      return tool.y + tool.height <= window.y;
    })
    .toBe(true);
  await expect(block.getByRole("button", { name: settings })).toHaveCount(0);
  const open = async (item: string) => {
    await block.locator(sourceSelector).click();
    await bubble(page).getByRole("button", { name: item, exact: true }).click();
  };
  await open("Animation and playback");
  const playback = page.getByRole("dialog", { name: "Animation and playback" });
  await expect(playback.getByRole("textbox", { name: "Transition (ms)" })).toHaveValue("260");
  await playback.getByText("Autoplay", { exact: true }).click();
  await expect(playback.getByRole("switch", { name: "Autoplay", exact: true })).toBeChecked();
  await playback.getByRole("switch", { name: "Loop playback", exact: true }).press("Space");
  await expect(
    playback.getByRole("switch", { name: "Loop playback", exact: true })
  ).not.toBeChecked();
  await playback.getByRole("textbox", { name: "Step interval (ms)" }).fill("1500");
  await playback.getByRole("button", { name: "Save", exact: true }).click();
  await expect(bubble(page).getByRole("button", { name: "Animation and playback" })).toBeFocused();
  const source = block.locator(sourceSelector);
  await source.click({ position: { x: 20, y: 55 } });
  const focusLines = bubble(page).getByRole("button", { name: "Focus lines", exact: true });
  await focusLines.click();
  await expect(block.locator("[data-code-focus-band]:visible")).toHaveCount(1);
  await page.getByTestId("save-draft").click();
  await page.reload();
  await expect(page.getByTestId("draft-status")).toHaveText("Editor ready");
  await expect(block.locator("[data-code-focus-band]:visible")).toHaveCount(1);
  await expect(block.getByRole("button", { name: "Pause code playback" })).toBeVisible();
  await block.getByRole("button", { name: "Pause code playback" }).click();
  await expect(block.getByRole("button", { name: "Start code playback" })).toBeVisible();
  await expect(block.getByRole("button", { name: settings })).toHaveCount(0);
  const start = block.getByRole("button", { name: "Start code playback" });
  await start.press("Enter");
  await page.mouse.move(0, 0);
  await expect(block.getByRole("radio", { name: "Props", exact: true })).toBeChecked();
  await expect(block.getByRole("radio", { name: "Animated", exact: true })).toBeChecked();
  await expect(start).toBeVisible();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(start).toHaveCount(0);
});

test("adapts to short and overflowing code even with saved stable height and morph disabled", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "odyssey_rich_text_draft:code-morph-preview",
      JSON.stringify({
        version: 1,
        savedAt: 1,
        postData: {},
        content: {
          type: "doc",
          content: [
            {
              type: "highlightedCodeBlock",
              attrs: {
                presentation: { height: "stable", maxHeight: 168, morph: false },
                snippets: [
                  { name: "Short", code: "const short = true;" },
                  { name: "Long", code: "// line\n".repeat(30) },
                ],
              },
            },
          ],
        },
      })
    );
  });
  await openEditor(page);
  const block = page.locator(blockSelector).first();
  const expand = block.getByRole("button", { name: "Expand code" });
  await expect(block.getByRole("radio", { name: "Short" })).toBeChecked();
  await expect(expand).toBeHidden();
  const shortHeight = (await block.boundingBox())!.height;
  expect(await measureSwitch(block, "Long")).toBeGreaterThan(100);
  await expect(expand).toBeVisible();
  await expect(expand).toHaveText("View code");
  await expect(block.locator("[data-code-fold-gradient]:visible")).toHaveCSS("opacity", "1");
  await expect(block.locator("[data-code-scroll]:visible")).toHaveCSS("max-height", "144px");
  const collapsedHeight = (await block.boundingBox())!.height;
  await expand.click();
  await expect(block.getByRole("button", { name: "Collapse code" })).toHaveAttribute(
    "aria-expanded",
    "true"
  );
  await expect
    .poll(async () => (await block.boundingBox())!.height)
    .toBeGreaterThan(collapsedHeight);
  expect(await measureSwitch(block, "Short")).toBeLessThan(-100);
  expect((await block.boundingBox())!.height).toBeCloseTo(shortHeight, 0);
});

test("marks multiple selected code lines directly from the toolbar and supports undo", async ({
  page,
}) => {
  await openEditor(page);
  const block = page.locator(blockSelector).first();
  const source = block.locator(sourceSelector);
  await source.click({ position: { x: 15, y: 54 } });
  await source.evaluate((pre) => {
    const lines = pre.textContent!.split("\n");
    let offset = lines.slice(0, 3).join("\n").length;
    const walker = document.createTreeWalker(pre, NodeFilter.SHOW_TEXT);
    const first = walker.nextNode()!;
    let last = first;
    while (offset > last.textContent!.length) {
      offset -= last.textContent!.length;
      last = walker.nextNode()!;
    }
    getSelection()!.setBaseAndExtent(first, 0, last, offset);
  });
  const focus = bubble(page).getByRole("button", { name: "Focus lines", exact: true });
  await focus.click();
  const band = block.locator("[data-code-focus-band]:visible");
  await expect(band).toHaveCount(1);
  await expect(band).toHaveCSS("height", "72px");
  await page.getByRole("button", { name: "Undo action", exact: true }).click();
  await expect(band).toHaveCount(0);
});

test("adapts and animates the height of segmented code on published articles", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/single/highlighted-code");
  const block = page.locator("[data-reading-code]").locator(blockSelector).first();
  await expect(block.getByRole("radio", { name: "Basic", exact: true })).toBeChecked();
  expect(await measureSwitch(block, "example.py")).toBeLessThan(-12);
  await expect(block.locator("code")).toContainText("print(message)");
  expect(await measureSwitch(block, "Basic")).toBeGreaterThan(12);
});

test("saves and resets code surface color through the native settings cell", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openEditor(page);
  const block = page.locator(blockSelector).first();
  const panel = block.locator("[data-code-panel]");
  const initialColor = await panel.evaluate((element) => getComputedStyle(element).backgroundColor);
  const dialog = page.getByRole("dialog", { name: "Typography and theme", exact: true });
  const cell = dialog.getByRole("button", { name: "Code surface", exact: true });
  const openTypography = async () => {
    await block.locator(sourceSelector).click({ position: { x: 12, y: 12 } });
    await bubble(page).getByRole("button", { name: "Typography and theme", exact: true }).click();
  };

  await openTypography();
  await expect(cell).toContainText("Theme default");
  await cell.press("Enter");
  const picker = page.getByRole("dialog", { name: "Code surface", exact: true });
  const hex = page.getByRole("textbox", { name: "Hex color", exact: true });
  const reset = picker.getByRole("button", { name: "Reset color", exact: true });
  await expect
    .poll(async () => {
      const trigger = await cell.boundingBox();
      const popover = await picker.boundingBox();
      if (!trigger || !popover) return Infinity;
      return Math.abs(trigger.x + trigger.width / 2 - popover.x - popover.width / 2);
    })
    .toBeLessThan(3);
  await expect(async () => {
    const inputBox = (await hex.boundingBox())!;
    const resetBox = (await reset.boundingBox())!;
    expect(resetBox.x).toBeGreaterThanOrEqual(inputBox.x + inputBox.width);
    expect(
      Math.abs(inputBox.y + inputBox.height / 2 - resetBox.y - resetBox.height / 2)
    ).toBeLessThan(2);
  }).toPass({ timeout: 5000 });
  await hex.fill("#456789");
  await hex.press("Tab");
  await expect(cell).toContainText("#456789");
  await hex.press("Escape");
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await expect(panel).toHaveCSS("background-color", "rgb(69, 103, 137)");
  await page.getByTestId("save-draft").click();
  await page.reload();
  await expect(panel).toHaveCSS("background-color", "rgb(69, 103, 137)");

  await openTypography();
  await expect(cell).toContainText("#456789");
  await cell.click();
  await reset.click();
  await expect(cell).toContainText("Theme default");
  await hex.press("Escape");
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await expect(panel).toHaveCSS("background-color", initialColor);
});
