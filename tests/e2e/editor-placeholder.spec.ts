import { expect, test } from "@playwright/test";
import type { Editor } from "@tiptap/core";

test("document prompt stays on the paragraph when a code block is selected", async ({ page }) => {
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
  const labeled = body.locator("[data-placeholder]");
  await expect(labeled).toHaveCount(2);
  const overlap = await body.evaluate((el) => {
    const prompts = [...el.querySelectorAll("[data-placeholder]")];
    const code = el.querySelector("[data-code-widget]")!.getBoundingClientRect();
    const cell = el.querySelector("td, th");
    return {
      labels: prompts.map((node) => node.getAttribute("data-placeholder")),
      tags: prompts.map((node) => node.tagName),
      overlaps: prompts.some((node) => {
        const box = node.getBoundingClientRect();
        return (
          box.top < code.bottom &&
          box.bottom > code.top &&
          box.left < code.right &&
          box.right > code.left
        );
      }),
      inCode: Boolean(
        el.querySelector("[data-code-widget] [data-placeholder], pre[data-placeholder]")
      ),
      cellLabeled: Boolean(
        cell?.querySelector("[data-placeholder]") || cell?.hasAttribute("data-placeholder")
      ),
    };
  });
  expect(overlap.labels).toEqual([
    "Start writing, or type / to insert a block.",
    "Start writing, or type / to insert a block.",
  ]);
  expect(overlap.tags).toEqual(["P", "P"]);
  expect(overlap.overlaps).toBe(false);
  expect(overlap.inCode).toBe(false);
  expect(overlap.cellLabeled).toBe(false);
});
