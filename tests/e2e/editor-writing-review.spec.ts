import { test, expect, type Page } from "@playwright/test";
test.use({ locale: "en-US", contextOptions: { reducedMotion: "reduce" }, actionTimeout: 7000 });
const button = (p: Page, name: string) => p.getByRole("button", { name, exact: true });
async function open(page: Page) {
  await page.goto("/test/rich-text?modal=1");
  await button(page, "Open editor").click();
  const body = page.locator(".tiptap[contenteditable=true]");
  await expect(body).toBeVisible();
  return body;
}
test("phone and light preview uses the reader and keeps the writing selection", async ({
  page,
}) => {
  const body = await open(page);
  await body.fill("Keep my place");
  await body.evaluate((el) =>
    (
      el as HTMLElement & { editor: import("@tiptap/core").Editor }
    ).editor.commands.setTextSelection(2)
  );
  await expect.poll(() => page.evaluate(() => getSelection()?.anchorOffset)).toBe(1);
  await button(page, "Preview").click();
  await button(page, "Phone").click();
  await button(page, "Light").click();
  const article = page.getByRole("article", { name: "Preview" });
  await expect(article.locator(".tiptap")).toHaveText("Keep my place");
  await expect(article).toHaveAttribute("data-theme", /-light/);
  await expect(article).toHaveCSS("max-width", "390px");
  await button(page, "Back to editor").click();
  await expect(body).toBeFocused();
  await page.keyboard.type("!");
  await expect(body).toHaveText("K!eep my place");
});
test("inserts an article from bracket search and keeps the following text outside the link", async ({
  page,
}) => {
  await page.route("**/api/v1/public/search/posts**", (r) =>
    r.fulfill({
      json: {
        code: 200,
        message: "OK",
        data: {
          list: [
            {
              id: "1",
              title: "React notes",
              slug: "react-notes",
              summary: null,
              content: null,
              authorName: null,
              categoryName: null,
              publishedAt: null,
              views: 1,
            },
          ],
          total: 1,
          page: 0,
          size: 8,
          totalPages: 1,
        },
      },
    })
  );
  const body = await open(page);
  await body.click();
  await page.keyboard.type("See [[React");
  await page.getByRole("option", { name: /React notes/ }).click();
  await expect(body.locator("a")).toHaveAttribute("href", "/single/react-notes");
  await page.keyboard.type(" next");
  await expect(body.locator("a")).toHaveText("React notes");
});
test("keeps personal notes out of the body and inserts a linked footnote in one edit", async ({
  page,
}) => {
  const body = await open(page);
  await body.fill("Source");
  await body.press("ControlOrMeta+a");
  await button(page, "Writing tools").click();
  await page.getByRole("tab", { name: "Notes", exact: true }).click();
  await page.getByRole("textbox", { name: "Personal note" }).fill("Private check");
  await button(page, "Add note").click();
  await expect(page.getByText("Private check", { exact: true })).toBeVisible();
  await page.getByRole("textbox", { name: "Footnote or reference" }).fill("Public source");
  await button(page, "Insert footnote").click();
  await expect(body).not.toContainText("Private check");
  await expect(body).toContainText("Public source");
  await expect(body.locator("a")).toHaveCount(2);
  await expect(body.locator("a").first()).toHaveAttribute("href", /^#note-body-/);
  await button(page, "Preview").click();
  const reader = page.getByRole("article", { name: "Preview" });
  await expect(reader).not.toContainText("Private check");
  const marker = reader.locator('a[id^="note-ref-"]');
  const reference = reader.locator('a[id^="note-body-"]');
  await expect(marker).toHaveText("[1]");
  await expect(reference).toHaveText("↑ 1");
  await expect(marker).toHaveAttribute("href", "#" + (await reference.getAttribute("id")));
  await expect(reference).toHaveAttribute("href", "#" + (await marker.getAttribute("id")));
  await button(page, "Back to editor").click();
  await body.press("ControlOrMeta+z");
  await expect(body).toHaveText("Source");
});

test("offers a local heading offline and closes bracket suggestions after a literal closing bracket", async ({
  page,
}) => {
  await page.route("**/api/v1/public/search/posts**", (r) => r.abort());
  const body = await open(page);
  await body.click();
  await page.keyboard.type("## Section Alpha");
  await body.press("Enter");
  await page.keyboard.type("[[Sec");
  await page.getByRole("option", { name: /Section Alpha/ }).click();
  const id = await body.locator("h2").getAttribute("id");
  expect(id).toBeTruthy();
  await expect(body.locator("a")).toHaveAttribute("href", "#" + id);
  await body.press("Enter");
  await page.keyboard.type("[[Sec");
  await expect(page.getByRole("option", { name: /Section Alpha/ })).toBeVisible();
  await page.keyboard.type("]]");
  await expect(page.getByRole("listbox", { name: "Link to a section or article" })).toHaveCount(0);
});

test("shows keyboard actions only above a reduced phone viewport and formats at the caret", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const body = await open(page);
  await body.click();
  const keyboardTools = page.getByRole("group", { name: "Keyboard tools" });
  await expect(keyboardTools).toHaveCount(0);
  await page.evaluate(() => {
    const viewport = window.visualViewport!;
    Object.defineProperty(viewport, "height", { configurable: true, value: 400 });
    viewport.dispatchEvent(new Event("resize"));
  });
  await keyboardTools.getByRole("button", { name: "Bold", exact: true }).click();
  await page.keyboard.type("Bold on mobile");
  await expect(body.locator("strong")).toHaveText("Bold on mobile");
  await keyboardTools.getByRole("button", { name: "Hide keyboard" }).click();
  await expect(body).not.toBeFocused();
  await page.evaluate(() => {
    const viewport = window.visualViewport!;
    Reflect.deleteProperty(viewport, "height");
    viewport.dispatchEvent(new Event("resize"));
  });
  await expect(keyboardTools).toHaveCount(0);
});

test("locates a Chinese typography suggestion and refreshes checks on the next visit", async ({
  page,
}) => {
  const body = await open(page);
  await body.fill("试试React");
  await button(page, "Open settings").click();
  await page.getByRole("button", { name: /Review 1 item$/ }).click();
  await expect(page.getByText("Review Chinese spacing and punctuation")).toBeVisible();
  await button(page, "Go to issue 1").click();
  await expect(body).toBeFocused();
  await expect.poll(() => page.evaluate(() => getSelection()?.toString())).toBe("试试React");
  await page.keyboard.insertText("试试 React");
  await button(page, "Open settings").click();
  await expect(button(page, "Back to editor")).toBeVisible();
  await expect(page.getByRole("button", { name: /Review .* items?$/ })).toHaveCount(0);
});

test("hides selection tools outside writing and keeps the selected passage on return", async ({
  page,
}) => {
  const body = await open(page);
  await body.fill("Selected passage");
  await body.press("End");
  await body.press("Shift+Home");
  const formatting = page.locator(".rich-text-editor__bubble-menu");
  await expect(formatting).toBeVisible();
  for (const label of ["Preview", "Open settings"]) {
    await button(page, label).click();
    await expect(formatting).toBeHidden();
    await button(page, "Back to editor").click();
    await expect(formatting).toBeVisible();
    await expect
      .poll(() => page.evaluate(() => getSelection()?.toString()))
      .toBe("Selected passage");
  }
});
