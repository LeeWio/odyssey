import { expect, test, type Page, type Locator } from "@playwright/test";

import type { Editor } from "@tiptap/core";
import { codeWrapSource } from "./fixtures/articles";

const specimen = "/test/rich-text?preview=highlighted-code";
const sourceOf = (block: Locator) =>
  block.locator("pre[data-code-source][data-node-view-content-react]:visible");
async function ready(page: Page, url = specimen) {
  await page.goto(url);
  await expect(page.getByTestId("draft-status")).toHaveText("Editor ready");
  await expect(page.locator('.ProseMirror[contenteditable="true"]')).toBeFocused();
}
const bubbleFor = (page: Page) =>
  page.getByRole("toolbar", { name: "Code block settings", exact: true });
async function menu(page: Page, block: Locator, action: string) {
  await sourceOf(block).click();
  const files = [
    "Rename snippet",
    "Add code snippet",
    "Duplicate file",
    "Move file right",
    "Remove snippet",
  ];
  await bubbleFor(page)
    .getByRole("button", {
      name: files.includes(action) ? "Code snippets" : action,
      exact: true,
    })
    .click();
  if (files.includes(action))
    await page.getByRole("menuitem", { name: action, exact: true }).click();
}
async function setCode(page: Page, source: Locator, text: string) {
  // A folded file only exposes the first several lines for pointer interaction.
  await source.evaluate((pre) => pre.closest("[data-code-scroll]")?.scrollTo({ top: 0 }));
  await source.click({ position: { x: 8, y: 8 } });
  await source.evaluate((element) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    const selection = window.getSelection()!;
    selection.removeAllRanges();
    selection.addRange(range);
  });
  await page.keyboard.insertText(text);
  await expect(source).toHaveText(text);
}
async function clipboard(page: Page) {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: async (text: string) => localStorage.setItem("copied-snippet", text) },
    })
  );
}

test("keeps existing code highlights while typing in prose and another snippet", async ({
  page,
}) => {
  await ready(page);
  const editor = page.locator('.ProseMirror[contenteditable="true"]');
  const blocks = editor.locator("[data-code-widget]");
  const untouched = sourceOf(blocks.nth(1));
  const tokens = untouched.locator("[data-code-token]");
  await expect(tokens.first()).toBeVisible();
  await expect(sourceOf(blocks.first()).locator("[data-code-token]").first()).toBeVisible();
  await untouched.evaluate((element) => {
    const read = () =>
      Array.from(element.querySelectorAll("[data-code-token]"), (token) => token.textContent);
    const initial = read();
    element.setAttribute("data-syntax-stable", "true");
    new MutationObserver(() => {
      if (JSON.stringify(read()) !== JSON.stringify(initial)) {
        element.setAttribute("data-syntax-stable", "false");
      }
    }).observe(element, { childList: true, subtree: true, characterData: true });
  });
  const paragraph = editor.locator(":scope > p").first();
  await paragraph.click();
  await page.keyboard.type("Editing the introduction", { delay: 25 });
  await expect(paragraph).toHaveText("Editing the introduction");
  await expect(untouched).toHaveAttribute("data-syntax-stable", "true");

  const edited = sourceOf(blocks.first());
  await setCode(page, edited, 'const updated = "new";');
  await expect(edited.locator("[data-code-token]").first()).toHaveText("const");
  await expect(untouched).toHaveAttribute("data-syntax-stable", "true");
});

test("@smoke edits native code with indentation, keyboard undo, and saved text", async ({
  page,
}) => {
  await ready(page);
  const block = page.locator("[data-code-widget]").first(),
    source = sourceOf(block);
  await setCode(page, source, "const total = 42;");
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await page.keyboard.type("total;");
  await expect(source).toHaveText("const total = 42;\n  total;");
  await page.keyboard.press("ControlOrMeta+z");
  await expect(source).not.toContainText("total;");
  await page.keyboard.press("ControlOrMeta+Shift+z");
  await expect(source).toHaveText("const total = 42;\n  total;");
  await page.keyboard.press("Home");
  await page.keyboard.press("Shift+Tab");
  await expect(source).toHaveText("const total = 42;\ntotal;");
  await page.getByTestId("save-draft").click();
  await page.reload();
  await expect(source).toHaveText("const total = 42;\ntotal;");
  await expect(block.locator("[data-code-line-numbers]:visible")).toHaveText("1\n2");
});

test("renames, adds, duplicates, reorders and removes files with native undo", async ({ page }) => {
  await ready(page);
  const block = page.locator("[data-code-widget]").first();
  await menu(page, block, "Rename snippet");
  const rename = page.getByRole("dialog", { name: "Rename snippet" });
  await rename.getByRole("textbox", { name: "Snippet name" }).fill("main.ts");
  await rename.getByRole("button", { name: "Save", exact: true }).click();
  await expect(block.getByRole("radio", { name: "main.ts" })).toBeChecked();
  await menu(page, block, "Add code snippet");
  const add = page.getByRole("dialog", { name: "Add code snippet" });
  await add.getByRole("textbox").fill("notes.txt");
  await add.getByRole("button", { name: "Add", exact: true }).click();
  await expect(block.getByRole("radio", { name: "notes.txt", exact: true })).toBeChecked();
  await setCode(page, sourceOf(block), "\t原生文本 🦉\n\nend\n");
  await menu(page, block, "Duplicate file");
  await expect(block.getByRole("radio", { name: "notes.txt copy", exact: true })).toBeChecked();
  await expect(sourceOf(block)).toHaveText("\t原生文本 🦉\n\nend\n");
  await menu(page, block, "Move file right");
  await expect(block.getByRole("radio").nth(3)).toHaveAccessibleName("notes.txt copy");
  await menu(page, block, "Remove snippet");
  await expect(block.getByRole("radio", { name: "notes.txt copy", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Undo action", exact: true }).click();
  await expect(block.getByRole("radio", { name: "notes.txt copy", exact: true })).toBeVisible();
});

test("find and replace includes inactive file text and selects the matching file", async ({
  page,
}) => {
  await ready(page);
  const block = page.locator("[data-code-widget]").first();
  await page.getByRole("button", { name: "Find and replace", exact: true }).click();
  await page.getByPlaceholder("Find", { exact: true }).fill("Welcome");
  await expect(page.getByText("1 / 2", { exact: true })).toBeVisible();
  await expect(block.getByRole("radio", { name: "example.py" })).toBeChecked();
  await expect(sourceOf(block)).toContainText("Welcome");
  await page.getByPlaceholder("Replace", { exact: true }).fill("Hello");
  await page.getByRole("button", { name: "Replace all", exact: true }).click();
  await expect(page.locator(".ProseMirror[contenteditable=true]")).not.toContainText("Welcome");
});

test("places None controls in the selection toolbar and persists line numbers", async ({
  page,
}) => {
  await clipboard(page);
  await ready(page);
  const block = page.locator("[data-code-widget]").nth(2);
  await menu(page, block, "Code block appearance");
  await page
    .getByRole("dialog", { name: "Code block appearance" })
    .getByRole("radio", { name: "None", exact: true })
    .click();
  await page.keyboard.press("Escape");
  await expect(block).toHaveAttribute("data-code-chrome", "none");
  await expect(block.getByRole("button", { name: "Copy code", exact: true })).toHaveCount(0);
  await bubbleFor(page).getByRole("button", { name: "Copy code", exact: true }).click();
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("copied-snippet")))
    .toContain("export function Counter");
  await sourceOf(block).click();
  await bubbleFor(page).getByRole("button", { name: "Code block appearance", exact: true }).click();
  const appearance = page.getByRole("dialog", { name: "Code block appearance" });
  await appearance.getByText("Show line numbers", { exact: true }).click();
  await expect(
    appearance.getByRole("switch", { name: "Show line numbers", exact: true })
  ).not.toBeChecked();
  await expect(block.locator("[data-code-line-numbers]")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.getByTestId("save-draft").click();
  await page.reload();
  await expect(block).toHaveAttribute("data-code-chrome", "none");
  await page.getByTestId("toggle-reading").click();
  await expect(block.getByRole("button", { name: "Copy code", exact: true })).toHaveCount(0);
  await expect(block.locator("[data-code-line-numbers]")).toHaveCount(0);
});

test("inserts native code and configures it inside the editor modal", async ({ page }) => {
  await page.goto("/test/rich-text?modal=1");
  await page.getByRole("button", { name: "Open editor", exact: true }).click();
  const editor = page.locator(".ProseMirror[contenteditable=true]");
  await editor.click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.press("Backspace");
  await page.keyboard.type("/code");
  await page.getByRole("option", { name: /^Code block/ }).click();
  const block = editor.locator("[data-code-widget]");
  await expect(block).toHaveAttribute("data-code-chrome", "none");
  await expect(block).toHaveAttribute("data-code-frame", "solid");
  await setCode(page, sourceOf(block), "def answer():\n  return 42");
  await menu(page, block, "Language");
  await page.getByRole("menuitemradio", { name: "Python", exact: true }).click();
  await expect(block.locator("[data-code-token]").first()).toHaveText("def");
  await menu(page, block, "Rename snippet");
  const name = page.getByRole("dialog", { name: "Rename snippet" }).getByRole("textbox");
  await name.fill("answer.py");
  await name.press("Enter");
  await expect(block.getByRole("region", { name: "answer.py", exact: true })).toBeVisible();
  await expect(sourceOf(block)).toHaveText("def answer():\n  return 42");
});

test("renders SSR first file without JavaScript and switches and copies on narrow screens", async ({
  browser,
  baseURL,
  page,
}) => {
  const noScript = await browser.newContext({
    javaScriptEnabled: false,
    baseURL,
    colorScheme: "light",
  });
  try {
    const origin = new URL(baseURL!).origin;
    await noScript.addCookies([{ name: "odyssey_theme_mode", value: "light", url: origin }]);
    const server = await noScript.newPage();
    await server.goto("/single/highlighted-code");
    await expect(server.getByRole("radio", { name: "Basic", exact: true })).toBeChecked();
    await expect(server.getByRole("radio", { name: "example.py", exact: true })).toBeDisabled();
    await expect(server.locator("[data-code-token]").first()).toHaveText("export");
    await expect(server.locator("[data-code-line-numbers]")).toHaveCount(1);
  } finally {
    await noScript.close();
  }
  await clipboard(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/single/highlighted-code");
  const block = page.locator("[data-code-widget]");
  await block.getByRole("radio", { name: "example.py", exact: true }).click();
  await expect(block.locator("code")).toContainText("print(message)");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await block.getByRole("button", { name: "Copy code", exact: true }).click();
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("copied-snippet")))
    .toBe(`message = "${"A long line ".repeat(18)}"\nprint(message)\n`);
});

test("aligns source and line numbers in edit and reading modes across themes", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  await ready(page);
  for (const reading of [false, true]) {
    if (reading) await page.getByTestId("toggle-reading").click();
    const block = page.locator("[data-code-widget]").first();
    await block.getByRole("radio", { name: "example.py", exact: true }).click();
    const pre = block.locator("pre:visible"),
      numbers = block.locator("[data-code-line-numbers]:visible");
    await expect(pre).toHaveCSS("line-height", "24px");
    await expect(numbers).toHaveCSS("line-height", "24px");
    await expect(pre).toHaveCSS("padding-top", "0px");
    await expect(pre).toHaveCSS("scrollbar-width", "none");
    const p = await pre.boundingBox(),
      n = await numbers.boundingBox();
    expect(Math.abs(p!.y - n!.y)).toBeLessThan(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true
    );
  }
});

test("keeps Mermaid source as the default and switches to an isolated preview", async ({
  page,
}) => {
  await page.goto("/test/rich-text?preview=mermaid");
  await expect(page.getByTestId("draft-status")).toHaveText("Editor ready");
  const block = page.locator("[data-code-widget]").first();
  const source = sourceOf(block);
  await expect(source).toBeVisible();
  await source.click();
  await expect(
    page.getByRole("toolbar", { name: "Code block settings", exact: true })
  ).toBeVisible();
  await page
    .getByRole("toolbar", { name: "Code block settings", exact: true })
    .getByRole("radio", { name: "Preview", exact: true })
    .click();
  await expect(block.locator("[data-mermaid-preview]")).toBeVisible();
  await expect(block.locator("[data-mermaid-preview] svg")).toBeVisible();
  await expect(source).toBeHidden();
  await block.locator("[data-mermaid-preview]").click({ position: { x: 12, y: 12 } });
  await expect(
    page.getByRole("toolbar", { name: "Code block settings", exact: true })
  ).toBeVisible();
  await page
    .getByRole("toolbar", { name: "Code block settings", exact: true })
    .getByRole("radio", { name: "Code", exact: true })
    .click();
  await expect(source).toBeVisible();
  await expect(block.locator("[data-mermaid-preview]")).toBeHidden();
});

for (const width of [1440, 390, 320]) {
  test(`wraps all article code from More at ${width}px`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width, height: 900 });
    await clipboard(page);
    await page.goto("/single/code-wrap");

    const bar = page.getByRole("toolbar", { name: "Article controls", exact: true });
    const more = bar.getByRole("button", { name: "More article actions" });
    await expect(bar.getByRole("button", { name: "Wrap code" })).toHaveCount(0);
    await more.click();
    const toggle = page.getByRole("button", { name: "Wrap code", exact: true });
    const sources = page.locator("[data-article-body] pre[data-code-source]");
    const source = sources.first();
    const widget = page.locator("[data-reading-code]").first();
    const expand = widget.getByRole("button", { name: "Expand code", exact: true });
    const isOverflowing = () =>
      sources.evaluateAll((elements) =>
        elements.map((element) => element.scrollWidth > element.clientWidth)
      );

    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    await toggle.press("Escape");
    const barBounds = (await bar.boundingBox())!;
    expect(barBounds.x).toBeGreaterThanOrEqual(0);
    expect(barBounds.x + barBounds.width).toBeLessThanOrEqual(width);
    if (width >= 390) expect(barBounds.height).toBeLessThan(60);
    expect(await isOverflowing()).toEqual([true, true]);
    await expect(source).toHaveCSS("scrollbar-width", "none");
    await expect(source).toHaveAttribute("tabindex", "0");
    await source.press("ArrowRight");
    await expect.poll(() => source.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
    await expect(expand).toHaveCount(0);

    await page.evaluate(() => scrollTo(0, 0));
    await more.click();
    await toggle.press("Space");
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await toggle.press("Escape");
    await expect.poll(isOverflowing).toEqual([false, false]);
    await expect(widget).not.toHaveAttribute("data-code-overflow");
    await expect(expand).toBeVisible();
    await expect(widget.locator("[data-code-scroll]")).toHaveCSS("scrollbar-width", "none");
    const firstLine = source.locator("[data-code-line]").first();
    await expect(firstLine.locator("[data-code-token]").first()).toHaveText("const");
    const focusHeight = (await firstLine.locator("[data-code-focus-band]").boundingBox())!.height;
    expect(focusHeight).toBeGreaterThan(24);
    await expect(source.locator("[data-code-line-number]")).toHaveCount(4);
    await expect(sources.last().locator("[data-code-line-number]")).toHaveCount(0);
    expect(await source.textContent()).toBe(codeWrapSource);
    await expect(expand).toHaveAttribute("aria-expanded", "false");
    await expand.click();
    await expect(widget.getByRole("button", { name: "Collapse code" })).toBeVisible();
    await widget.getByRole("button", { name: "Copy code", exact: true }).click();
    await expect
      .poll(() => page.evaluate(() => localStorage.getItem("copied-snippet")))
      .toBe(codeWrapSource);

    await page.evaluate(() => scrollTo(0, 0));
    await more.click();
    await toggle.press("Enter");
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    await expect.poll(isOverflowing).toEqual([true, true]);
  });
}

test("keeps file cursor, selection and scroll while switching files and supports keyboard exit", async ({
  page,
}) => {
  await ready(page);
  const block = page.locator("[data-code-widget]").first(),
    source = sourceOf(block);
  const code = "a".repeat(180) + "\n" + "line\n".repeat(99);
  await setCode(page, source, code);
  await expect(block.getByRole("button", { name: "Expand code", exact: true })).toBeVisible();
  await source.evaluate((element) => {
    const range = document.createRange();
    const text = document.createTreeWalker(element, NodeFilter.SHOW_TEXT).nextNode()!;
    range.setStart(text, 30);
    range.setEnd(text, 33);
    const selection = window.getSelection()!;
    selection.removeAllRanges();
    selection.addRange(range);
  });
  // Browser-generated scroll events save UI state without changing document history.
  await block.locator("pre:visible").evaluate((element) => {
    element.scrollLeft = 40;
  });
  await block.getByRole("radio", { name: "example.py", exact: true }).click();
  await block.getByRole("radio", { name: "Basic", exact: true }).click();
  await expect
    .poll(() => block.locator("pre:visible").evaluate((element) => element.scrollLeft))
    .toBe(40);
  // Native focus may reveal the remembered caret and adjust scroll in WebKit.
  await page.locator(".ProseMirror[contenteditable=true]").focus();
  await expect.poll(() => page.evaluate(() => window.getSelection()?.toString())).toBe("aaa");
  await source.click({ position: { x: 8, y: 8 } });
  await page.keyboard.press("Escape");
  await expect(
    bubbleFor(page).getByRole("button", { name: "Code block appearance", exact: true })
  ).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(bubbleFor(page).getByRole("button", { name: "Focus lines" })).toBeFocused();
});

test("keeps editor instances isolated and gives clipboard failures visible feedback", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async () => {
          throw new Error("denied");
        },
      },
    })
  );
  await page.goto(specimen + "&multiple=1");
  const first = page
    .getByRole("region", { name: "First editor", exact: true })
    .locator("[data-code-widget]")
    .first();
  const second = page
    .getByRole("region", { name: "Second editor", exact: true })
    .locator("[data-code-widget]")
    .first();
  await expect(first.getByRole("radio", { name: "Basic", exact: true })).toBeChecked();
  await first.getByRole("radio", { name: "example.py", exact: true }).click();
  await expect(second.getByRole("radio", { name: "Basic", exact: true })).toBeChecked();
  await first.getByRole("button", { name: "Copy code", exact: true }).click();
  await expect(page.getByText("Unable to copy code.", { exact: true })).toBeVisible();
});

test("switches files from the Bubble Menu in Window and None chrome", async ({ page }) => {
  await ready(page);
  const block = page.locator("[data-code-widget]").first();
  for (const appearance of ["Windows", "None"]) {
    await menu(page, block, "Code block appearance");
    await page
      .getByRole("dialog", { name: "Code block appearance" })
      .getByRole("radio", { name: appearance, exact: true })
      .click();
    await page.keyboard.press("Escape");
    await expect(block).toHaveAttribute("data-code-chrome", appearance.toLowerCase());
    await expect(block.getByRole("radio")).toHaveCount(0);
    await sourceOf(block).click();
    await bubbleFor(page).getByRole("button", { name: "Code snippets" }).click();
    await page.getByRole("menuitemradio", { name: "example.py", exact: true }).click();
    await expect(sourceOf(block)).toContainText("Welcome");
    await expect(block.getByRole("button", { name: "Copy code", exact: true })).toHaveCount(
      appearance === "None" ? 0 : 1
    );
  }
  await menu(page, block, "Code block appearance");
  await expect(
    page
      .getByRole("dialog", { name: "Code block appearance" })
      .getByRole("radio", { name: "None", exact: true })
  ).toBeChecked();
});

test("preserves readable source under forced colors and handles large input before asynchronous highlighting", async ({
  page,
}, testInfo) => {
  await page.emulateMedia({ forcedColors: "active", reducedMotion: "reduce" });
  await ready(page);
  const block = page.locator("[data-code-widget]").first(),
    source = sourceOf(block);
  const measurements = [];
  for (const length of [1000, 10000, 50000]) {
    const line = "const answer = 42; // sample\n";
    const code = line.repeat(Math.ceil(length / line.length)).slice(0, length);
    const start = Date.now();
    await setCode(page, source, code);
    measurements.push({ characters: code.length, interactionMs: Date.now() - start });
  }
  await expect(block.locator("pre:visible")).toHaveCSS("white-space", "pre");
  await expect(block.getByRole("button", { name: "Expand code", exact: true })).toBeVisible();
  await block.getByRole("button", { name: "Expand code", exact: true }).click();
  await expect(block.getByRole("button", { name: "Collapse code", exact: true })).toHaveAttribute(
    "aria-expanded",
    "true"
  );
  await testInfo.attach("code-input-measurements", {
    body: JSON.stringify(measurements, null, 2),
    contentType: "application/json",
  });
});

test("keeps file boundaries intact on Backspace and exits a group with Control or Command Enter", async ({
  page,
}) => {
  await ready(page);
  const block = page.locator("[data-code-widget]").first();
  await block.getByRole("radio", { name: "example.py", exact: true }).click();
  const source = sourceOf(block);
  await source.evaluate((element) => {
    const range = document.createRange();
    range.setStart(element.firstChild!, 0);
    range.collapse(true);
    const selection = window.getSelection()!;
    selection.removeAllRanges();
    selection.addRange(range);
  });
  await page.locator(".ProseMirror[contenteditable=true]").focus();
  await page.keyboard.press("Backspace");
  await expect(block.getByRole("radio")).toHaveCount(2);
  await expect(source).toContainText("greeting =");
  await source.click();
  await page.keyboard.press("ControlOrMeta+Enter");
  await page.keyboard.type("Outside the group");
  await expect(
    page.locator(".ProseMirror[contenteditable=true] > p").filter({ hasText: "Outside the group" })
  ).toBeVisible();
  await expect(source).not.toContainText("Outside the group");
});

for (const mode of ["light", "dark"] as const) {
  test(`code menus inherit the Glass ${mode} surface and apply changes inside the article editor`, async ({
    page,
    baseURL,
  }) => {
    await page.setViewportSize({ width: mode === "dark" ? 390 : 1280, height: 850 });
    await page.context().addCookies([{ name: "odyssey_locale", value: "en", url: baseURL! }]);
    await page.addInitScript((mode) => {
      localStorage.setItem("odyssey_theme_variant", "glass");
      localStorage.setItem("odyssey_theme_mode", mode);
    }, mode);
    await page.goto("/test/rich-text?modal=1");
    await page.getByRole("button", { name: "Open editor", exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", `glass-${mode}`);
    const body = page.getByRole("textbox", { name: "Article body", exact: true });
    await body.evaluate((el) => {
      const editor = (el as HTMLElement & { editor: Editor }).editor;
      editor.commands.setContent({
        type: "doc",
        content: [
          {
            type: "highlightedCodeBlock",
            content: ["first", "second"].map((name) => ({
              type: "codeSnippet",
              attrs: { name, language: "typescript" },
              content: [{ type: "text", text: name }],
            })),
          },
          { type: "paragraph" },
        ],
      });
    });
    const block = body.locator("[data-code-widget]");
    const toolbar = bubbleFor(page);
    const themeOverlay = await page
      .locator("html")
      .evaluate((el) => getComputedStyle(el).getPropertyValue("--overlay"));
    const expectGlass = async (surface: Locator) => {
      await expect(surface).toBeVisible();
      expect(
        await surface.evaluate((el) => getComputedStyle(el).getPropertyValue("--overlay"))
      ).toBe(themeOverlay);
    };

    await sourceOf(block).click({ position: { x: 10, y: 10 } });
    await toolbar.getByRole("button", { name: "Code snippets", exact: true }).click();
    const files = page.getByRole("menu", { name: "Code snippets", exact: true });
    await expectGlass(files);
    await files.getByRole("menuitemradio", { name: "second", exact: true }).click();
    await expect(sourceOf(block)).toHaveText("second");

    const language = toolbar.getByRole("button", { name: "Language", exact: true });
    await language.press("Enter");
    const languages = page.getByRole("menu", { name: "Language", exact: true });
    await expectGlass(languages);
    await languages.getByRole("menuitemradio", { name: "Python", exact: true }).press("Enter");
    await expect(language).toHaveText("Python");

    await toolbar.getByRole("button", { name: "Code block appearance", exact: true }).click();
    const appearance = page.getByRole("dialog", { name: "Code block appearance", exact: true });
    await expectGlass(appearance);
    await appearance.getByRole("radio", { name: "Windows", exact: true }).click();
    await expect(block).toHaveAttribute("data-code-chrome", "windows");
    await page.keyboard.press("Escape");
    await toolbar.getByRole("button", { name: "Typography and theme", exact: true }).click();
    const typography = page.getByRole("dialog", { name: "Typography and theme", exact: true });
    await expectGlass(typography);
    await typography.getByRole("button", { name: "Code surface", exact: true }).click();
    const picker = page.getByRole("dialog", { name: "Code surface", exact: true });
    await expect(picker.getByRole("textbox", { name: "Hex color", exact: true })).toBeVisible();
    await picker.getByRole("textbox", { name: "Hex color", exact: true }).fill("#456789");
    await picker.getByRole("textbox", { name: "Hex color", exact: true }).press("Escape");
    await typography.getByRole("button", { name: "Save", exact: true }).click();
    await expect(block.locator("[data-code-panel]")).toHaveCSS(
      "background-color",
      "rgb(69, 103, 137)"
    );
  });
}

test("shows Mermaid diagrams without source and preserves file trees on the public reader @smoke", async ({
  page,
}) => {
  await page.goto("/single/mermaid-reading");
  const body = page.locator("[data-article-body]");
  const diagrams = body.getByRole("img", { name: "Rendered diagram" });
  await expect(body.locator("pre")).toHaveCount(1);
  await expect(body.locator("pre")).toContainText("README.md");
  await expect(diagrams).toHaveCount(2, { timeout: 20000 });
  for (const diagram of await diagrams.all()) {
    await expect(diagram).toBeVisible();
    await expect
      .poll(() => diagram.evaluate((node) => (node as HTMLImageElement).naturalWidth))
      .toBeGreaterThan(0);
  }
  await expect(body.locator("pre")).toHaveCount(1);
  await expect(body).not.toContainText("flowchart LR");
  await expect(body).not.toContainText("pie");
});

test("keeps a readable collapsed Mermaid fallback without JavaScript", async ({
  browser,
  baseURL,
}) => {
  const page = await browser.newPage({ javaScriptEnabled: false, baseURL, locale: "en-US" });
  try {
    await page.goto("/single/mermaid-reading");
    const diagram = page.locator("[data-reading-diagram]").last();
    await expect(diagram.locator("pre")).toBeHidden();
    await diagram.locator("summary").click();
    await expect(diagram.locator("pre")).toBeVisible();
    await expect(diagram.locator("pre")).toContainText("flowchart LR");
  } finally {
    await page.close();
  }
});

test("switches mixed files between Mermaid, code and a collapsed error fallback", async ({
  page,
}) => {
  await page.goto("/single/mermaid-files");
  const widget = page.locator("[data-reading-code]");
  const image = widget.getByRole("img", { name: "Rendered diagram" });
  await expect(image).toBeVisible({ timeout: 20000 });
  await expect(widget.locator("pre")).toHaveCount(0);
  await widget.getByRole("radio", { name: "main.ts" }).click();
  await expect(widget.locator("pre")).toHaveText("const answer = 42;");
  await expect(image).toHaveCount(0);
  await widget.getByRole("radio", { name: "invalid.mmd" }).click();
  await expect(widget.getByRole("status")).toContainText("Diagram unavailable");
  await expect(widget.locator("pre")).toBeHidden();
  await widget.locator("summary").click();
  await expect(widget.locator("pre")).toHaveText("invalid diagram");
  await widget.getByRole("radio", { name: "flow.mmd" }).click();
  await expect(image).toBeVisible();
  await expect(widget.locator("pre")).toHaveCount(0);
});
