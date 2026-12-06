import { expect, test, type Locator } from "@playwright/test";
import type { Editor } from "@tiptap/core";

const prompt = "Start writing, or type / to insert a block.";

// HeroUI paints the hint with ::before, so a textContent assertion misses it.
function paintedHints(body: Locator) {
  return body.locator("[data-placeholder]").evaluateAll((nodes) =>
    nodes.flatMap((node) => {
      const content = getComputedStyle(node, "::before").content;
      return ["none", "normal", '""'].includes(content) ? [] : [content];
    })
  );
}

test("only the single empty article paragraph paints the writing prompt", async ({ page }) => {
  await page.goto("/test/rich-text?modal=1");
  await page.getByRole("button", { name: "Open editor", exact: true }).click();
  const body = page.getByRole("textbox", { name: "Article body", exact: true });
  const clearBody = () =>
    body.evaluate((el) => (el as HTMLElement & { editor: Editor }).editor.commands.clearContent());

  await clearBody();
  await expect.poll(() => paintedHints(body)).toEqual([JSON.stringify(prompt)]);
  await body.pressSequentially("/code");
  await page.getByRole("option", { name: /^Code block/ }).click();
  await expect(body.locator("[data-code-widget]")).toBeVisible();
  await expect.poll(() => paintedHints(body)).toEqual([]);
  await body.locator(":scope > p").last().click();
  await expect.poll(() => paintedHints(body)).toEqual([]);

  await clearBody();
  await body.pressSequentially("Hello");
  await body.press("Enter");
  await expect.poll(() => paintedHints(body)).toEqual([]);

  for (const [query, option, block] of [
    ["table", /^Table/, "table"],
    ["callout", /^Callout/, "[data-type=callout]"],
    ["quote", /^Blockquote/, "blockquote"],
    ["bullet", /^Bulleted list/, "ul"],
    ["h2", /^Heading 2/, "h2"],
    ["columns", /^Columns/, "[data-type=columns]"],
    ["details", /^Details/, "[data-type=details]"],
  ] as const) {
    await test.step(query, async () => {
      await clearBody();
      await body.pressSequentially(`/${query}`);
      await page.getByRole("option", { name: option }).click();
      await expect(body.locator(block).first()).toBeVisible();
      await expect.poll(() => paintedHints(body)).toEqual([]);
    });
  }

  await clearBody();
  await expect.poll(() => paintedHints(body)).toEqual([JSON.stringify(prompt)]);
});
