import { test, expect, type Page } from "@playwright/test";
import { exportDocx } from "../../components/rich-text/utils/docx";

test.use({ locale: "en-US", contextOptions: { reducedMotion: "reduce" }, actionTimeout: 9000 });
const button = (p: Page, name: string) => p.getByRole("button", { name, exact: true });
async function open(page: Page) {
  await page.goto("/test/rich-text?modal=1");
  await button(page, "Open editor").click();
  const body = page.locator(".tiptap[contenteditable=true]");
  await body.fill("Original");
  return body;
}
test("rejects a malformed Word file, previews the next file and allows a single undo", async ({
  page,
}) => {
  const body = await open(page);
  await button(page, "Import or export content").click();
  const panel = page.getByRole("dialog", { name: "Import or export document content" });
  const input = panel.locator("input[type=file]");
  const file = {
    name: "document.docx",
    mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    buffer: Buffer.from("broken"),
  };
  await input.setInputFiles(file);
  await expect(page.getByText(/Could not read the file/)).toBeVisible();
  await expect(button(page, "Import")).toBeDisabled();
  await expect(body).toHaveText("Original");
  const doc = exportDocx({
    type: "doc",
    content: [
      { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Imported 文档" }] },
    ],
  });
  await input.setInputFiles({ ...file, buffer: Buffer.from(doc) });
  await expect(panel.getByText(/DOCX keeps/)).toBeVisible();
  await expect(body).toHaveText("Original");
  await button(page, "Import").click();
  await expect(body.locator("h2")).toHaveText("Imported 文档");
  await body.press("ControlOrMeta+z");
  await expect(body).toHaveText("Original");
});
test("edits Markdown only after checking it and exports a Word archive on a phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const body = await open(page);
  await button(page, "More writing tools").click();
  await button(page, "Import or export content").click();
  await button(page, "Edit current Markdown").click();
  const field = page.locator("#content-interoperability-source");
  await expect(field).toHaveValue(/Original/);
  await field.fill("## Edited");
  await expect(button(page, "Import")).toBeDisabled();
  await button(page, "Check content").click();
  await button(page, "Import").click();
  await expect(body.locator("h2")).toHaveText("Edited");
  await button(page, "Import or export content").click();
  await page.getByRole("tab", { name: "Export", exact: true }).click();
  const download = page.waitForEvent("download");
  await button(page, "Word (.docx)").click();
  expect((await download).suggestedFilename()).toBe("odyssey-content.docx");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
test("filters a merged snippet library and preserves originals on invalid import", async ({
  page,
}) => {
  const body = await open(page);
  await button(page, "Writing tools").click();
  await page.getByRole("tab", { name: "Library" }).click();
  async function load(content: unknown[]) {
    const picker = page.waitForEvent("filechooser");
    await button(page, "Import snippets").click();
    await (
      await picker
    ).setFiles({
      name: "library.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(content)),
    });
  }
  const content = [{ type: "text", text: "A reusable line" }];
  await load([
    { name: "One", category: "Spring", content },
    { name: "Two", category: "Autumn", content },
  ]);
  await button(page, "Favorite One").click();
  const search = page.getByRole("textbox", { name: "Find snippets" });
  await search.fill("Spring");
  await expect(button(page, "Two")).toHaveCount(0);
  await search.fill("");
  await page.getByText("Favorites only", { exact: true }).click();
  await expect(page.getByRole("checkbox", { name: "Favorites only" })).toBeChecked();
  await expect(button(page, "Two")).toHaveCount(0);
  await load([
    { name: "One", content: [{ type: "text", text: "overwrite" }] },
    { name: "Broken", content: [{ type: "unknown" }] },
  ]);
  await expect(page.getByText(/Existing snippets were kept/)).toBeVisible();
  await button(page, "One").click();
  await expect(body).toContainText("A reusable line");
  await expect(body).not.toContainText("overwrite");
});
