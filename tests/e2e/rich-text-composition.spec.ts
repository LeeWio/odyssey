import { expect, test, type CDPSession } from "@playwright/test";
import type { Editor } from "@tiptap/core";

// The IME handles Backspace by shortening its preedit range. A keyboard.press
// would send an ordinary deletion to the editor and miss this regression.
function compose(session: CDPSession, text: string) {
  return session.send("Input.imeSetComposition", {
    text,
    selectionStart: text.length,
    selectionEnd: text.length,
  });
}

test("keeps Chinese composition active through repeated Backspace in the article editor", async ({
  page,
}) => {
  await page.goto("/test/rich-text?modal=1");
  await page.getByRole("button", { name: "Open editor", exact: true }).click();
  const body = page.getByRole("textbox", { name: "Article body", exact: true });
  await body.evaluate((el) =>
    (el as HTMLElement & { editor: Editor }).editor.commands.clearContent()
  );
  await expect(body).toBeFocused();
  const session = await page.context().newCDPSession(page);
  await compose(session, "zheshizhonngwen");
  await compose(session, "zheshizhonngwe");
  await expect(body).toHaveText("zheshizhonngwe");
  await compose(session, "zheshizhonngw");
  await compose(session, "zheshizhongwen");
  await session.send("Input.insertText", { text: "这是中文" });
  await expect(body).toHaveText("这是中文");
  await expect(body).toBeFocused();
  await page.keyboard.press("ControlOrMeta+z");
  await expect(body).toHaveText("");
});

test("cancelling shortened pinyin preserves surrounding text and normal Backspace", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/test/rich-text?preview=lifecycle");
  const body = page.locator('.ProseMirror[contenteditable="true"]');
  const paragraph = body.locator("p").first();
  await paragraph.click();
  await page.keyboard.insertText("前后");
  await expect(paragraph).toContainText("前后");
  const original = await paragraph.innerText();
  await page.keyboard.press("ArrowLeft");
  const session = await page.context().newCDPSession(page);
  await compose(session, "zhong");
  await compose(session, "zhon");
  await expect(paragraph).toHaveText(original.replace("前后", "前zhon后"));
  await compose(session, "");
  await expect(paragraph).toHaveText(original);
  await page.keyboard.press("Backspace");
  await expect(paragraph).toHaveText(original.replace("前后", "后"));
});
