import { expect, test } from "@playwright/test";
import type { Editor } from "@tiptap/core";

test("searches the insert catalogue with a Chinese keyboard on a narrow screen", async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.context().addCookies([{ name: "odyssey_locale", value: "zh", url: baseURL! }]);
  await page.goto("/test/rich-text?preview=callouts");
  await expect(page.getByTestId("draft-status")).toHaveText("Editor ready");
  const toolbar = page.getByRole("toolbar").first();
  const more = toolbar.getByRole("button", { name: "更多写作工具" });
  await expect(more).toHaveAttribute("aria-expanded", "false");
  await more.click();
  await expect(toolbar.getByRole("button", { name: "加粗", exact: true })).toBeVisible();
  await more.click();
  await toolbar.getByRole("button", { name: "插入", exact: true }).click();
  const search = page.getByRole("textbox", { name: "搜索命令" });
  await search.fill("附件");
  await search.dispatchEvent("keydown", { key: "Enter", isComposing: true });
  await expect(search).toBeVisible();
  await search.press("ArrowDown");
  await expect(page.getByRole("button", { name: "附件", exact: true })).toBeFocused();
  await search.press("Enter");
  await expect(page.getByText("添加附件", { exact: true })).toBeVisible();
  await expect(search).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("converts a disclosure back to paragraphs with its title and body intact", async ({
  page,
}) => {
  await page.goto("/test/rich-text");
  await expect(page.getByTestId("draft-status")).toHaveText("Editor ready");
  const editor = page.locator(".ProseMirror[contenteditable=true]");
  await editor.evaluate((el) => {
    const ed = (el as HTMLElement & { editor: Editor }).editor;
    ed.commands.setContent({
      type: "doc",
      content: [
        {
          type: "details",
          attrs: { open: true },
          content: [
            { type: "detailsSummary", content: [{ type: "text", text: "Trip notes" }] },
            {
              type: "detailsContent",
              content: [
                { type: "paragraph", content: [{ type: "text", text: "A river crossing." }] },
              ],
            },
          ],
        },
      ],
    });
  });
  await editor.getByText("Trip notes", { exact: true }).click();
  await page.getByRole("button", { name: "Convert to regular blocks" }).click();
  await expect(editor.locator(":scope > p").first()).toHaveText("Trip notes");
  await expect(editor.locator(":scope > p").nth(1)).toHaveText("A river crossing.");
});

test("retains an attachment on cancellation and replaces the original while editing another block", async ({
  page,
}) => {
  await page.goto("/test/rich-text");
  await expect(page.getByTestId("draft-status")).toHaveText("Editor ready");
  const editor = page.locator(".ProseMirror[contenteditable=true]");
  await editor.evaluate((el) => {
    (el as HTMLElement & { editor: Editor }).editor.commands.setContent({
      type: "doc",
      content: [
        {
          type: "attachment",
          attrs: { fileName: "Original.txt", src: "/original.txt", uploadId: "expired-id" },
        },
        { type: "paragraph", content: [{ type: "text", text: "Another paragraph" }] },
        { type: "attachment", attrs: { fileName: "Other.txt", src: "/other.txt" } },
      ],
    });
  });
  const replacement = {
    name: "Revised.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("Revised"),
  };
  async function replace() {
    await editor.getByText("Original.txt", { exact: true }).click();
    const chooser = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "Replace file", exact: true }).click();
    await (await chooser).setFiles(replacement);
  }
  await page.route("**/api/v1/admin/files/upload", (r) =>
    r.fulfill({ status: 503, body: "Unavailable" })
  );
  await replace();
  await expect(editor.getByRole("button", { name: "Retry uploading Revised.txt" })).toBeVisible();
  await editor.getByRole("button", { name: "Remove Revised.txt" }).click();
  await expect(editor.getByText("Original.txt", { exact: true })).toBeVisible();
  await expect(editor.getByRole("link").first()).toHaveAttribute("href", "/original.txt");
  let release!: () => void;
  const held = new Promise<void>((done) => {
    release = done;
  });
  await page.route("**/api/v1/admin/files/upload", async (route) => {
    await held;
    await route.fulfill({
      json: {
        code: 200,
        message: "OK",
        data: {
          originalName: "Revised.txt",
          fileName: "revised.txt",
          fileType: "text/plain",
          fileSize: 7,
          fileUrl: "/revised.txt",
          thumbnailUrl: null,
          width: null,
          height: null,
          createdAt: "2026-12-06T00:00:00Z",
        },
      },
    });
  });
  const uploadStarted = page.waitForRequest(
    (request) => request.url().endsWith("/api/v1/admin/files/upload") && request.method() === "POST"
  );
  await replace();
  await uploadStarted;
  await editor.getByText("Another paragraph", { exact: true }).click();
  await page.keyboard.press("End");
  await expect(editor).toBeFocused();
  await page.keyboard.type(" edited");
  release();
  await expect(editor.getByRole("link").first()).toHaveAttribute("href", "/revised.txt");
  await expect(editor.getByRole("link").last()).toHaveAttribute("href", "/other.txt");
  await expect(editor.getByText("Another paragraph edited", { exact: true })).toBeVisible();
});

test("jumps from the mobile outline to a late heading and resumes writing", async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.context().addCookies([{ name: "odyssey_locale", value: "zh", url: baseURL! }]);
  await page.goto("/test/rich-text?modal=1");
  await page.getByRole("button", { name: "Open editor" }).click();
  const body = page.getByRole("textbox", { name: "文章正文", exact: true });
  const outline = page.getByRole("button", { name: "大纲", exact: true });
  await expect(body).toBeVisible();
  await expect(outline).toHaveCount(0);
  await body.evaluate((el) => {
    const editor = (el as HTMLElement & { editor: Editor }).editor;
    editor.commands.setContent({
      type: "doc",
      content: Array.from({ length: 24 }, (_, index) => [
        {
          type: "heading",
          attrs: { level: (index % 3) + 1 },
          content: [{ type: "text", text: `章节 ${index + 1}` }],
        },
        { type: "paragraph", content: [{ type: "text", text: "沿着海岸继续走。" }] },
      ]).flat(),
    });
    editor.commands.focus("start");
  });
  await outline.press("Enter");
  const menu = page.getByRole("menu", { name: "大纲" });
  await expect(menu.getByRole("menuitemradio")).toHaveCount(24);
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await expect(menu).toBeHidden();
  await expect(body).toBeFocused();
  await expect(body.getByRole("heading", { name: "章节 24", exact: true })).toBeInViewport();
  await page.setViewportSize({ width: 320, height: 420 });
  const scroller = body.locator('xpath=ancestor::*[@data-slot="rich-text-editor-content"]');
  // Mobile Safari can scroll the editable element again after its keyboard resizes the viewport.
  await scroller.evaluate((el) => el.scrollTo({ top: 0, behavior: "instant" }));
  await expect
    .poll(() =>
      body.evaluate((el) => {
        const editor = (el as HTMLElement & { editor: Editor }).editor;
        const caret = editor.view.coordsAtPos(editor.state.selection.head);
        const bounds = el
          .closest('[data-slot="rich-text-editor-content"]')!
          .getBoundingClientRect();
        return caret.top >= bounds.top && caret.bottom <= bounds.bottom;
      })
    )
    .toBe(true);
  await page.keyboard.insertText("终章 · ");
  await expect(body.locator("h3").last()).toHaveText("终章 · 章节 24");
  await body.press("ControlOrMeta+End");
  for (let i = 0; i < 6; i++) await body.press("Enter");
  const caret = await body.evaluate((el) => {
    const editor = (el as HTMLElement & { editor: Editor }).editor;
    return editor.view.coordsAtPos(editor.state.selection.from).bottom;
  });
  const bounds = (await scroller.boundingBox())!;
  expect(bounds.y + bounds.height - caret).toBeGreaterThanOrEqual(20);
  expect(new URL(page.url()).hash).toBe("");
});

test.describe("mobile insert menu", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 320, height: 760 } });

  test("keeps the prompt clear and inserts an emoji from the nested picker", async ({ page }) => {
    await page.goto("/test/rich-text?modal=1");
    await page.getByRole("button", { name: "Open editor" }).tap();
    const body = page.getByRole("textbox", { name: "Article body", exact: true });
    const emptyLine = page.getByRole("toolbar", { name: "Insert block" });
    await expect(body).toBeEditable();
    await expect(emptyLine).toBeHidden();
    await body.pressSequentially("Hello");
    await body.press("Enter");
    await expect(emptyLine).toBeInViewport({ ratio: 1 });
    await emptyLine.getByRole("button", { name: "Heading 2" }).tap();
    await expect(body.locator("h2")).toHaveCount(1);
    await expect(emptyLine).toBeHidden();

    await page.getByRole("button", { name: "Insert", exact: true }).tap();
    await page.getByRole("textbox", { name: "Search commands" }).fill("emoji");
    await page.getByRole("button", { name: "Emoji", exact: true }).tap();
    const search = page.getByRole("searchbox", { name: "Search emoji" });
    await search.fill("grinning");
    await page.locator('[data-slot="emoji-picker-item"]').first().tap();
    await expect(body.locator('[data-type="emoji"]')).toHaveCount(1);
    await expect(search).toBeHidden();
    await expect(body).toBeFocused();
  });
});
