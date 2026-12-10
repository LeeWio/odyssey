import { expect, test, type Locator, type Page } from "@playwright/test";

const editorSelector = '.ProseMirror[contenteditable="true"]';

async function clearEditor(page: Page) {
  await page.locator(editorSelector).focus();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.press("Backspace");
  await expect(page.locator(editorSelector)).toHaveText("");
  await expect(page.locator(editorSelector)).toBeFocused();
}

async function expectOnTop(menu: Locator) {
  await expect(menu).toBeVisible();
  await expect
    .poll(() =>
      menu.evaluate((element) => {
        const rect = element.getBoundingClientRect();
        return element.contains(document.elementFromPoint(rect.left + 20, rect.top + 20));
      })
    )
    .toBe(true);
}

test("opens the formula editor from the Equation slash command", async ({ page }) => {
  await page.goto("/test/rich-text");
  await expect(page.getByTestId("draft-status")).toHaveText("Editor ready");
  const editor = page.locator(editorSelector);

  for (const text of ["/equation", "Before /equation"]) {
    await clearEditor(page);
    await page.keyboard.type(text);
    await page.getByRole("option", { name: /^Equation/ }).click();

    const formulaEditor = page.getByRole("toolbar", { name: "Formula actions" });
    const source = formulaEditor.getByRole("textbox", { name: "LaTeX" });
    await expect(source).toHaveValue("x");
    await source.fill("E = mc^2");
    await source.press("ControlOrMeta+Enter");
    await expect(editor.locator('[data-type="block-math"]')).toHaveAttribute(
      "data-latex",
      "E = mc^2"
    );
    await expect(editor).not.toContainText("/equation");
    if (text.startsWith("Before")) await expect(editor).toContainText("Before");
  }
});

for (const { modal, mode } of [
  { modal: false, mode: "dark" },
  { modal: true, mode: "dark" },
  { modal: true, mode: "light" },
]) {
  test(`slash and mention suggestions support mouse, keyboard and repeated dismissal in ${modal ? "modal" : "page"} (${mode})`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.addInitScript((mode) => {
      localStorage.clear();
      localStorage.setItem("odyssey_theme_variant", "glass");
      localStorage.setItem("odyssey_theme_mode", mode);
    }, mode);
    await page.route("**/api/v1/users/mentions**", async (route) => {
      await route.fulfill({
        json: {
          code: 200,
          message: "OK",
          data: [
            { id: 91, username: "alice", nickname: "Alice", avatar: null },
            { id: 92, username: "bob", nickname: "Bob", avatar: null },
          ],
        },
      });
    });
    await page.goto(`/test/rich-text${modal ? "?modal=1" : ""}`);
    if (modal) await page.getByRole("button", { name: "Open editor", exact: true }).click();
    const editor = page.locator(editorSelector);
    await expect(editor).toBeVisible();
    const menu = page.locator('[data-slot="rich-text-editor-suggestion-menu"]');

    await clearEditor(page);
    await page.keyboard.type("/h2");
    await expectOnTop(menu);
    expect(
      await menu.evaluate(
        (element) => element.parentElement?.matches('[data-slot="modal-container"]') ?? false
      )
    ).toBe(modal);
    await page.getByRole("option", { name: /Heading 2/ }).click();
    await expect(editor.locator("h2")).toBeEmpty();
    await expect(menu).toHaveCount(0);

    await clearEditor(page);
    await page.keyboard.type("/heading");
    await expectOnTop(menu);
    const thirdHeading = page.getByRole("option", { name: /Heading 3/ });
    await thirdHeading.hover();
    await expect(thirdHeading).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("Enter");
    await expect(editor.locator("h2")).toBeEmpty();
    await expect(menu).toHaveCount(0);

    await clearEditor(page);
    await page.keyboard.type("@");
    await expectOnTop(menu);
    await page.getByRole("option", { name: /alice/ }).click();
    await expect(editor.locator('[data-type="mention"]')).toHaveAttribute("data-id", "91");
    await expect(menu).toHaveCount(0);

    await clearEditor(page);
    await page.keyboard.type("@");
    await expectOnTop(menu);
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(editor.locator('[data-type="mention"]')).toHaveAttribute("data-id", "92");
    await expect(menu).toHaveCount(0);

    for (const trigger of ["/", "@", "/", "@"]) {
      await clearEditor(page);
      await page.keyboard.type(trigger);
      await expectOnTop(menu);
      await page.keyboard.press("Escape");
      await expect(menu).toHaveCount(0);
      if (modal)
        await expect(
          page.getByRole("dialog", { name: "Create article", exact: true })
        ).toBeVisible();
    }
    await expect(editor).toBeFocused();
    await clearEditor(page);
    await page.keyboard.type("/");
    await expectOnTop(menu);
    await menu.getByRole("listbox").focus();
    await page.keyboard.press("Escape");
    await expect(menu).toHaveCount(0);
    await expect(editor).toBeFocused();

    if (modal) {
      await expect(page.getByRole("alertdialog")).toHaveCount(0);
      await page.keyboard.press("Escape");
      await page.getByRole("button", { name: "Discard draft", exact: true }).click();
      await expect(editor).toHaveCount(0);
      await page.getByRole("button", { name: "Open editor", exact: true }).click();
      await expect(editor).toBeVisible();
      await clearEditor(page);
      await page.keyboard.type("/");
      await expectOnTop(menu);
      await page.keyboard.press("Escape");
      await expect(menu).toHaveCount(0);
    }
    expect(errors).toEqual([]);
  });
}

test("writes and unwraps a callout after switching article settings on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/test/rich-text?modal=1");
  await page.getByRole("button", { name: "Open editor", exact: true }).click();
  const editor = page.locator(editorSelector);
  await clearEditor(page);
  await page.keyboard.type("/callout");
  await expect(page.getByRole("option", { name: /Note/ })).toBeVisible();
  await page.keyboard.press("Enter");
  await page.keyboard.type("Take a spare battery.");
  await expect(editor.locator("[data-callout-body]")).toHaveText("Take a spare battery.");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Keep it dry.");
  await page.getByRole("button", { name: "Open settings" }).click();
  await expect(editor).toBeHidden();
  const cover = page.getByRole("button", { name: "Cover appearance" });
  await expect(cover).toHaveAttribute("aria-expanded", "false");
  await cover.click();
  await expect(cover).toHaveAttribute("aria-expanded", "true");
  await page.getByRole("button", { name: "Back to editor" }).click();
  await expect(editor).toBeFocused();
  await expect
    .poll(() => editor.evaluate((el) => el.ownerDocument.getSelection()?.anchorNode?.textContent))
    .toBe("Keep it dry.");
  const menu = page.getByRole("toolbar", { name: "Callout", exact: true });
  await menu.getByRole("radio", { name: "Warning", exact: true }).click();
  await expect(editor.getByRole("note")).toHaveAttribute("data-kind", "warning");
  await expect(editor.locator("[data-callout-label]")).toHaveText("Warning");
  await menu.getByRole("button", { name: "Convert to regular blocks" }).click();
  await expect(editor.getByRole("note")).toHaveCount(0);
  await expect(editor.locator(":scope > p").filter({ hasText: "Keep it dry." })).toBeVisible();
  await expect(
    editor.locator(":scope > p").filter({ hasText: "Take a spare battery." })
  ).toBeVisible();
  await page.keyboard.press("ControlOrMeta+z");
  await expect(editor.locator("[data-callout-body] > p")).toHaveText([
    "Take a spare battery.",
    "Keep it dry.",
  ]);
});

test("selects a video on the canvas, edits its URL, and preserves the player in reading mode", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("https://www.youtube-nocookie.com/**", (route) =>
    route.fulfill({ contentType: "text/html", body: "<button>Player control</button>" })
  );
  await page.goto("/test/rich-text?preview=video");
  const block = page.locator(editorSelector).locator("[data-youtube-video]");
  await block.click();
  const menu = page.getByRole("toolbar", { name: "Edit video" });
  const link = menu.getByRole("textbox", { name: /YouTube URL/ });
  await expect(link).toHaveValue(/jNQXAC9IVRw/);
  await link.fill("https://youtu.be/dQw4w9WgXcQ");
  await menu.getByRole("button", { name: "Apply link" }).click();
  await expect(block.locator("iframe")).toHaveAttribute("src", /embed\/dQw4w9WgXcQ/);
  await page.getByTestId("toggle-reading").click();
  await expect(menu).toBeHidden();
  const play = page
    .frameLocator("[data-youtube-video] iframe")
    .getByRole("button", { name: "Player control" });
  await play.click();
  await expect(play).toBeFocused();
});

test("inserts video links from slash or paste and keeps other YouTube pages as text", async ({
  page,
}) => {
  await page.route("https://www.youtube-nocookie.com/**", (route) =>
    route.fulfill({ contentType: "text/html", body: "<p>Test player</p>" })
  );
  await page.goto("/test/rich-text?preview=video");
  await clearEditor(page);
  const editor = page.locator(editorSelector);
  const videos = editor.locator("[data-youtube-video]");
  const home = "https://www.youtube.com/feed/trending";
  const video = "https://youtu.be/jNQXAC9IVRw";
  await page.keyboard.type("/youtube");
  await page.getByRole("option", { name: /^YouTube/ }).click();
  const dialog = page.getByRole("dialog", { name: "Insert YouTube video" });
  const url = dialog.getByRole("textbox", { name: /YouTube URL/ });
  await url.fill(home);
  await expect(dialog.getByRole("button", { name: "Insert video" })).toBeDisabled();
  await url.fill(video);
  await url.press("Enter");
  await expect(dialog).toBeHidden();
  await expect(videos).toHaveCount(1);

  await videos.click();
  await page.getByRole("button", { name: "Remove video" }).click();
  await expect(videos).toHaveCount(0);
  for (const text of [home, video]) {
    await clearEditor(page);
    await editor.evaluate((element, text) => {
      const data = new DataTransfer();
      data.setData("text/plain", text);
      element.dispatchEvent(
        new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true })
      );
    }, text);
    if (text === home) {
      await expect(editor).toHaveText(home);
      await expect(videos).toHaveCount(0);
    } else {
      await expect(videos.locator("iframe")).toHaveAttribute("src", /embed\/jNQXAC9IVRw/);
    }
  }
});

test("browses slash categories and searches across them from a Chinese mobile editor", async ({
  page,
  context,
}) => {
  await context.addCookies([
    { name: "odyssey_locale", value: "zh", url: test.info().project.use.baseURL! },
  ]);
  await page.setViewportSize({ width: 320, height: 550 });
  await page.goto("/test/rich-text?preview=slash");
  const editor = page.locator(editorSelector);
  const list = page.getByRole("listbox", { name: "插入内容块" });
  const categories = page.getByRole("tablist", { name: "内容分类" });
  await categories.getByRole("tab", { name: "媒体" }).click();
  await expect(list.getByRole("option", { name: "图片", exact: true })).toBeVisible();
  await expect(editor).toBeFocused();
  await page.keyboard.press("ArrowDown");
  const audio = list.getByRole("option", { name: "音频" });
  await expect(audio).toHaveAttribute("aria-selected", "true");
  await expect(audio).toHaveAttribute("data-hovered", "true");
  await expect(editor).toHaveAttribute("aria-activedescendant", (await audio.getAttribute("id"))!);
  await page.keyboard.insertText("表格");
  await expect(categories).toHaveCount(0);
  await expect(list.getByRole("option")).toHaveCount(1);
  await page.keyboard.press("Enter");
  await expect(editor.locator("table")).toHaveCount(1);
  await expect(editor).not.toHaveAttribute("aria-controls", /.+/);
  await clearEditor(page);
  await page.keyboard.type("/nomatch");
  await expect(page.getByText("没有匹配的内容块")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(editor).toHaveText("/nomatch");
});

test("Chinese mentions keep the active result visible and distinguish empty results from failed searches", async ({
  page,
  context,
}) => {
  await context.addCookies([
    { name: "odyssey_locale", value: "zh", url: test.info().project.use.baseURL! },
  ]);
  await page.setViewportSize({ width: 320, height: 550 });
  await page.route("**/api/v1/users/mentions**", async (route) => {
    const q = new URL(route.request().url()).searchParams.get("q");
    if (q === "x") return route.fulfill({ status: 503, json: { message: "Unavailable" } });
    const data = q
      ? []
      : Array.from({ length: 20 }, (_, i) => ({
          id: i + 1,
          username: `user${i + 1}`,
          nickname: `作者${i + 1}`,
          avatar: null,
        }));
    return route.fulfill({ json: { code: 200, message: "OK", data } });
  });
  await page.goto("/test/rich-text?modal=1");
  await page.getByRole("button", { name: "Open editor", exact: true }).click();
  const editor = page.locator(editorSelector);
  await clearEditor(page);
  await page.keyboard.type("@");
  const list = page.getByRole("listbox", { name: "提及用户" });
  await expect(list.getByRole("option")).toHaveCount(20);
  for (let i = 1; i < 20; i++) await page.keyboard.press("ArrowDown");
  const last = list.getByRole("option").last();
  await expect(last).toHaveAttribute("aria-selected", "true");
  await expect(editor).toHaveAttribute("aria-activedescendant", (await last.getAttribute("id"))!);
  await expect(last).toBeInViewport({ ratio: 0.95 });
  await expect(editor).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(editor.locator('[data-type="mention"]')).toHaveAttribute("data-id", "20");
  await expect(editor).not.toHaveAttribute("aria-controls", /.+/);

  await clearEditor(page);
  await page.keyboard.type("@z");
  await expect(page.getByText("没有找到用户")).toBeVisible();
  await page.keyboard.press("Backspace");
  await page.keyboard.type("x");
  await expect(page.getByText("暂时无法搜索用户")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(editor).toHaveText("@x");
});

test("keeps the writing tools reachable in a narrow modal and returns to writing after inserting a callout", async ({
  page,
  context,
}) => {
  await context.addCookies([
    { name: "odyssey_locale", value: "zh", url: test.info().project.use.baseURL! },
  ]);
  await page.setViewportSize({ width: 320, height: 600 });
  await page.goto("/test/rich-text?modal=1");
  await page.getByRole("button", { name: "Open editor", exact: true }).click();
  const tools = page.getByRole("toolbar", { name: "写作工具栏" });
  const insert = tools.getByRole("button", { name: "插入", exact: true });
  const editor = page.locator(editorSelector);
  await clearEditor(page);
  await page.keyboard.insertText("打包清单");
  // A heading has a longer label than the default paragraph style.
  const block = tools.getByRole("button", { name: /^段落样式/ });
  await block.click();
  await page.getByRole("menuitemradio").last().click();
  await expect(editor.locator("h3")).toHaveText("打包清单");
  for (const button of await tools.getByRole("button").all())
    await expect(button).toBeInViewport({ ratio: 1 });
  await insert.press("Enter");
  const palette = page.getByRole("dialog", { name: "插入", exact: true });
  await expect(palette).toBeInViewport({ ratio: 1 });
  await palette.getByRole("button", { name: "插入表格" }).click();
  await expect(page.getByRole("grid", { name: "选择表格尺寸" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("grid", { name: "选择表格尺寸" })).toBeHidden();
  await expect(palette.getByRole("button", { name: "插入表格" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(palette).toBeHidden();
  await expect(insert).toBeFocused();
  await insert.press("Enter");
  await palette.getByRole("button", { name: "插入提示块" }).click();
  await expect(palette).toBeHidden();
  await expect(editor.getByRole("note")).toContainText("打包清单");
  await expect(editor).toBeFocused();
  await tools.getByRole("button", { name: "撤销", exact: true }).click();
  await expect(editor.getByRole("note")).toHaveCount(0);
  await expect(editor).toContainText("打包清单");
});
