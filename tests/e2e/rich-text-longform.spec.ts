import { expect, test, type Page } from "@playwright/test";
import type { Editor, JSONContent } from "@tiptap/core";

test.use({ locale: "en-US", contextOptions: { reducedMotion: "reduce" }, actionTimeout: 8000 });
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const bodyOf = (page: Page) => page.locator(".tiptap[contenteditable=true]");
const text = (value: string) => ({ type: "text", text: value });
const paragraph = (value: string) => ({ type: "paragraph", content: [text(value)] });
const heading = (value: string, level = 2) => ({
  type: "heading",
  attrs: { level },
  content: [text(value)],
});

async function open(page: Page, content?: JSONContent[]) {
  await page.goto("/test/rich-text?modal=1");
  await button(page, "Open editor").click();
  const body = bodyOf(page);
  await expect(body).toBeVisible();
  if (content)
    await body.evaluate((element, nodes) => {
      const editor = (element as HTMLElement & { editor: Editor }).editor;
      editor.commands.setContent({ type: "doc", content: nodes });
      editor.commands.focus("start");
    }, content);
  return body;
}

async function tools(page: Page, tab?: string) {
  await button(page, "Writing tools").click();
  if (tab) await page.getByRole("tab", { name: tab, exact: true }).click();
  return page.getByRole("dialog", { name: "Writing tools", exact: true });
}

test("centers the caret, dims controls, counts selection and preserves focus on a phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const body = await open(page, [paragraph("春天 hello world")]);
  await body.press("ControlOrMeta+a");
  const modal = await tools(page);
  await expect(modal.getByText("Selection", { exact: true })).toBeVisible();
  await expect(modal.getByRole("group", { name: "Stats" })).toContainText(
    "Document221 minSelection221 min"
  );
  for (const name of ["Focus mode", "Typewriter mode"]) {
    await modal.getByRole("switch", { name }).press("Space");
    await expect(modal.getByRole("switch", { name })).toBeChecked();
  }
  await button(page, "Back to writing").click();
  await expect(body).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await page.mouse.move(5, 5);
  await page.keyboard.type("hello");
  const delta = () =>
    body.evaluate((element) => {
      const editor = (element as HTMLElement & { editor: Editor }).editor;
      const rect = element
        .closest('[data-slot="rich-text-editor-content"]')!
        .getBoundingClientRect();
      const caret = editor.view.coordsAtPos(editor.state.selection.head);
      return Math.abs((caret.top + caret.bottom - rect.top - rect.bottom) / 2);
    });
  await expect.poll(delta).toBeLessThan(4);
  await expect(page.getByRole("toolbar").first().locator("..")).toHaveCSS("opacity", "0.2");
  await page.setViewportSize({ width: 360, height: 460 });
  await expect.poll(delta).toBeLessThan(4);
});

test("drags entire sections, undoes once and folds without changing the draft", async ({
  page,
}) => {
  const body = await open(page, [
    heading("Alpha"),
    paragraph("First"),
    heading("Nested", 3),
    paragraph("Second"),
    heading("Beta"),
    paragraph("Third"),
  ]);
  const panel = await tools(page, "Outline");
  const first = panel.getByRole("button", { name: /Alpha/ });
  await first.dragTo(panel.getByRole("button", { name: /Beta/ }));
  await expect(panel).toBeHidden();
  await expect(body.locator("h2").first()).toHaveText("Beta");
  await expect(body.locator("p")).toHaveText(["Third", "First", "Second"]);
  await body.press("ControlOrMeta+z");
  await expect(body.locator("h2").first()).toHaveText("Alpha");
  await tools(page, "Outline");
  await first.click();
  await button(page, "Fold section").click();
  await expect(body.getByText("Nested")).toBeHidden();
  await expect(body.getByText("Third")).toBeVisible();
  await tools(page, "Outline");
  await first.click();
  await button(page, "Expand section").click();
  await expect(body.getByText("Nested")).toBeVisible();
  await tools(page, "Outline");
  await first.click();
  await button(page, "H1").click();
  await expect(body.locator("h1")).toHaveText("Alpha");
});

test("extends, moves and converts adjacent blocks", async ({ page }) => {
  const body = await open(page, [paragraph("One"), paragraph("Two"), paragraph("Three")]);
  const pair = async () => {
    const panel = await tools(page, "Blocks");
    await panel.getByRole("button", { name: /One/ }).click();
    await panel.getByRole("button", { name: /Extend/ }).click();
    await panel.getByRole("button", { name: /Two/ }).click();
  };
  await pair();
  await button(page, "Move down").click();
  await expect(body.locator("p")).toHaveText(["Three", "One", "Two"]);
  await pair();
  await button(page, "H2").click();
  await expect(body.locator("h2")).toHaveText(["One", "Two"]);
  await pair();
  await button(page, "Duplicate").click();
  await expect(body.locator("h2")).toHaveText(["One", "Two", "One", "Two"]);
});

test("keeps inline code and clear formatting within reach in the phone selection toolbar", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const body = await open(page, [paragraph("Autumn"), paragraph("Spring")]);
  await body.getByText("Autumn").dblclick({ position: { x: 18, y: 10 } });
  const menu = page.getByRole("toolbar", { name: "Selection formatting toolbar" });
  const code = menu.getByRole("button", { name: "Inline code", exact: true });
  const clear = menu.getByRole("button", { name: "Clear formatting", exact: true });
  for (const control of [code, clear, menu.getByRole("button", { name: "Copy formatting" })]) {
    await expect(control).toBeInViewport({ ratio: 1 });
  }
  await code.press("Enter");
  await expect(body.locator("p > code")).toHaveText("Autumn");
  await expect(code).toHaveAttribute("aria-pressed", "true");
  await clear.click();
  await expect(body.locator("code")).toHaveCount(0);
  await expect(body.locator("p")).toHaveText(["Autumn", "Spring"]);
  await body.press("ControlOrMeta+z");
  await expect(body.locator("p > code")).toHaveText("Autumn");
  await code.click();
  await expect(body.locator("code")).toHaveCount(0);
});

test("copies formatting, saves a snippet and reuses it through slash commands", async ({
  page,
}) => {
  const body = await open(page, [
    { type: "paragraph", content: [{ ...text("Spring"), marks: [{ type: "bold" }] }] },
    paragraph("Autumn"),
  ]);
  await body.getByText("Spring").dblclick();
  const menu = page.getByRole("toolbar", { name: "Selection formatting toolbar" });
  await menu.getByRole("button", { name: "Copy formatting" }).click();
  await page.keyboard.press("ArrowRight");
  await expect(menu).toBeHidden();
  await body.getByText("Autumn").dblclick({ position: { x: 18, y: 10 } });
  await expect.poll(() => page.evaluate(() => getSelection()?.toString())).toBe("Autumn");
  await menu.getByRole("button", { name: "Apply formatting" }).click();
  await expect(body.locator("strong")).toHaveText(["Spring", "Autumn"]);
  await body.getByText("Autumn").dblclick();
  const modal = await tools(page, "Library");
  await modal.getByRole("textbox", { name: "Snippet name" }).fill("season");
  await button(page, "Save snippet").click();
  await expect(button(page, "season")).toBeVisible();
  await button(page, "Back to writing").click();
  await expect(body).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect
    .poll(() =>
      body.evaluate((el) => (el as HTMLElement & { editor: Editor }).editor.state.selection.from)
    )
    .toBe(15);
  await page.keyboard.press("Enter");
  await page.keyboard.type("/season");
  await page.getByRole("option", { name: /season/ }).click();
  await expect(body.locator("strong")).toHaveText(["Spring", "Autumn", "Autumn"]);
  await body.press("Enter");
  await page.keyboard.type("/weekly");
  await page.getByRole("option", { name: /Weekly report/ }).click();
  await expect(body.locator("h2")).toHaveText(["This week", "Blockers", "Next week"]);
  await expect(body).not.toContainText("/weekly");
});

test("previews Chinese typography before changing the text and preserves marks", async ({
  page,
}) => {
  const body = await open(page, [
    paragraph("中文Hello,你好  世界!"),
    { type: "paragraph", content: [{ ...text("中文Code"), marks: [{ type: "code" }] }] },
  ]);
  const panel = await tools(page, "Polish");
  await expect(panel).toContainText("中文 Hello，你好 世界！");
  await expect(body).toContainText("中文Hello");
  await panel.getByRole("button", { name: /Apply changes/ }).click();
  await expect(body).toContainText("中文 Hello，你好 世界！");
  await expect(body.locator("code")).toHaveText("中文Code");
  await body.press("ControlOrMeta+z");
  await expect(body).toContainText("中文Hello");
});

test("restores position after the matching server draft loads without autosaving", async ({
  page,
}) => {
  const content = {
    type: "doc",
    content: Array.from({ length: 80 }, (_, i) => paragraph("Line " + i)),
  };
  let writes = 0;
  await page.route("**/api/v1/admin/posts/editor-drafts/new", (route) => {
    if (route.request().method() !== "GET") writes++;
    return route.fulfill({
      json: {
        code: 200,
        message: "OK",
        data: {
          content,
          postData: { title: "Test", content: JSON.stringify(content) },
          revision: "r1",
          savedAt: "2026-12-16T00:00:00Z",
        },
      },
    });
  });
  const start = async () => {
    await page.goto("/test/rich-text?modal=1&postId=new");
    await button(page, "Open editor").click();
    await expect(bodyOf(page)).toContainText("Line 79");
  };
  const position = () =>
    bodyOf(page).evaluate((element) => {
      const editor = (element as HTMLElement & { editor: Editor }).editor;
      return [
        editor.state.selection.head,
        element.closest('[data-slot="rich-text-editor-content"]')!.scrollTop,
      ];
    });
  await start();
  await bodyOf(page).getByText("Line 68", { exact: true }).click();
  await expect
    .poll(async () =>
      bodyOf(page).evaluate(
        (element) =>
          (element as HTMLElement & { editor: Editor }).editor.state.selection.$head.parent
            .textContent
      )
    )
    .toBe("Line 68");
  await page.keyboard.press("End");
  await expect.poll(async () => (await position())[0]).toBe(610);
  await bodyOf(page)
    .getByText("Line 68", { exact: true })
    .evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  // Wait for the editor's own caret reveal and debounced scroll persistence.
  await expect
    .poll(() =>
      page.evaluate(() => {
        const raw = Object.entries(localStorage).find(([key]) =>
          key.includes("odyssey:position:1")
        )?.[1];
        const saved = raw && JSON.parse(raw);
        return (
          saved?.pos === 610 &&
          saved.top === document.querySelector('[data-slot="rich-text-editor-content"]')?.scrollTop
        );
      })
    )
    .toBe(true);
  const prior = await position();
  expect(prior[1]).toBeGreaterThan(100);
  await button(page, "Close editor").click();
  await expect(bodyOf(page)).toBeHidden();
  await start();
  await expect.poll(position).toEqual(prior);
  expect(writes).toBe(0);
});
