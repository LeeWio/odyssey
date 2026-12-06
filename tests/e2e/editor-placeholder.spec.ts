import { expect, test } from "@playwright/test";
import type { Editor } from "@tiptap/core";

test("document prompt disappears after a code block is inserted", async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 800 });
  await page.addInitScript(() => {
    localStorage.setItem("odyssey_theme_variant", "glass");
    localStorage.setItem("odyssey_theme_mode", "dark");
  });
  await page.goto("/test/rich-text?modal=1");
  await page.getByRole("button", { name: "Open editor", exact: true }).click();
  const body = page.getByRole("textbox", { name: "Article body", exact: true });
  await body.evaluate((el) => {
    const editor = (el as HTMLElement & { editor: Editor }).editor;
    editor.commands.setContent({
      type: "doc",
      content: [
        {
          type: "highlightedCodeBlock",
          content: [{ type: "codeSnippet", attrs: { language: "typescript" } }],
        },
        { type: "paragraph" },
        {
          type: "table",
          content: [
            {
              type: "tableRow",
              content: [
                { type: "tableHeader", content: [{ type: "paragraph" }] },
                { type: "tableHeader", content: [{ type: "paragraph" }] },
              ],
            },
          ],
        },
      ],
    });
    editor.commands.setTextSelection(1);
  });
  await expect(body.locator("[data-placeholder]")).toHaveCount(0);
  await expect(body).not.toContainText("Start writing, or type / to insert a block.");
});
