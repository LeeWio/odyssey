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
