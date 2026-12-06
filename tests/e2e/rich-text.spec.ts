import { expect, test } from "@playwright/test";

const editorSelector = '.ProseMirror[contenteditable="true"]';

test.beforeEach(async ({ page }) => {
  await page.goto("/test/rich-text", { waitUntil: "domcontentloaded" });
  await page.evaluate(() => window.localStorage.clear());
  await page.reload();
  await expect(page.getByTestId("draft-status")).toHaveText("Editor ready");
});

test("loads the persisted schema fixture in the real editor", async ({ page }) => {
  const editor = page.locator(editorSelector);

  await expect(editor).toBeVisible();
  await expect(editor.locator("h1")).toHaveText("Odyssey schema fixture");
  await expect(page.getByTestId("schema-nodes")).toContainText("columns");
  await expect(page.getByTestId("schema-nodes")).toContainText("details");
  await expect(page.getByTestId("schema-nodes")).toContainText("table");
  await expect(page.getByTestId("schema-nodes")).toContainText("taskList");
  await expect(editor.locator('ul[data-type="taskList"]')).toHaveCount(2);
  await expect(editor.locator('li[data-type="taskItem"]')).toHaveCount(3);
  await expect(editor.locator('pre[data-code-source][data-language="typescript"]')).toContainText(
    "const stable = true;"
  );
  await expect(page.getByText(/\d+ characters, \d+ words/)).toBeVisible();
  await expect(page.getByTestId("draft-status")).not.toContainText("Content error");
});

test("creates a task list from the HeroUI toolbar", async ({ page }) => {
  const editor = page.locator(editorSelector);
  const paragraph = editor.locator("p").filter({ hasText: "Bold and linked text" });

  await paragraph.click();
  await page.getByRole("button", { name: "More formatting", exact: true }).click();
  await page.getByRole("menuitemcheckbox", { name: "Task list" }).click();
  await expect(editor.locator('ul[data-type="taskList"]')).toHaveCount(3);
  await expect(editor.locator('li[data-type="taskItem"]')).toHaveCount(4);
});

test("preserves nested tasks and code language after save and reload", async ({ page }) => {
  const editor = page.locator(editorSelector);
  const completedTask = page.getByRole("checkbox", { name: /Completed task/ });

  await expect(completedTask).toBeChecked();
  // HeroUI Checkbox control overlays the native input; force avoids pointer-event interception.
  await completedTask.click({ force: true });
  await expect(completedTask).not.toBeChecked();

  await page.getByTestId("save-draft").click();
  await expect(page.getByTestId("draft-status")).toHaveText("Draft saved");
  await page.reload();
  await expect(page.getByTestId("draft-status")).toHaveText("Editor ready");

  await expect(editor.locator('ul[data-type="taskList"]')).toHaveCount(2);
  await expect(editor.locator('li[data-type="taskItem"]')).toHaveCount(3);
  await expect(page.getByRole("checkbox", { name: /Completed task/ })).not.toBeChecked();
  await expect(editor.locator('pre[data-code-source][data-language="typescript"]')).toContainText(
    "const stable = true;"
  );
});

test("supports find and replace from keyboard and mouse", async ({ page }) => {
  const editor = page.locator(editorSelector);

  await editor.locator("p").first().click();
  await page.keyboard.press("Meta+f");
  await expect(page.getByRole("dialog", { name: "Find and replace" })).toBeVisible();

  await page.getByPlaceholder("Find").fill("Nested");
  await expect(page.getByText("1 / 3")).toBeVisible();
  await page.getByPlaceholder("Replace").fill("Layered");
  await page.getByRole("button", { name: "Replace all" }).click();
  await expect(editor).not.toContainText("Nested");
  await expect(editor).toContainText("Layered child task");

  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Find and replace" })).toBeHidden();
  await page.getByRole("button", { name: "Find and replace" }).click();
  await expect(page.getByRole("dialog", { name: "Find and replace" })).toBeVisible();
});

test("applies find options and regex examples", async ({ page }) => {
  const editor = page.locator(editorSelector);

  await editor.locator("p").first().click();
  await page.keyboard.press("Meta+f");
  await page.getByPlaceholder("Find").fill("nested");
  await expect(page.getByText("1 / 3")).toBeVisible();

  await page.getByRole("switch", { name: "Match case" }).press("Space");
  await expect(page.getByText("0 / 0")).toBeVisible();
  await page.getByRole("switch", { name: "Match case" }).press("Space");

  await page.getByPlaceholder("Find").fill("Nest");
  await expect(page.getByText("1 / 3")).toBeVisible();
  await page.getByRole("switch", { name: "Whole words" }).press("Space");
  await expect(page.getByText("0 / 0")).toBeVisible();

  await page.getByRole("switch", { name: "Use regular expression" }).press("Space");
  await expect(page.getByRole("switch", { name: "Whole words" })).toBeDisabled();
  await page.getByRole("button", { name: /Either term/ }).click();
  await expect(page.getByPlaceholder("Find")).toHaveValue("cat|tiptap");
});

test("selects, reorders, duplicates and deletes blocks from the drag handle menu", async ({
  page,
}) => {
  const editor = page.locator(editorSelector);
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"], {
    origin: new URL(page.url()).origin,
  });
  const paragraph = editor.locator("p").filter({ hasText: "Bold and linked text" });

  await paragraph.hover();
  const blockActions = page.getByRole("button", { name: "Block actions" });
  await expect(blockActions).toBeVisible();
  await blockActions.click();
  await expect(page.getByRole("menu", { name: "Block actions" })).toBeHidden();
  await blockActions.click({ delay: 600 });
  await expect(page.getByRole("menu", { name: "Block actions" })).toBeVisible();
  await expect(paragraph).toHaveClass(/ProseMirror-selectednode/);

  await page.getByRole("menuitem", { name: "Move down" }).click();
  await expect(editor.locator(":scope > ul").first()).toHaveText("List item");
  await expect(editor.locator(":scope > p").first()).toContainText("Bold and linked text");
  await page.getByTestId("save-draft").click();
  await expect(page.getByTestId("draft-status")).toHaveText("Draft saved");
  await page.reload();
  await expect(page.getByTestId("draft-status")).toHaveText("Editor ready");
  await expect(editor.locator(":scope > ul").first()).toHaveText("List item");
  await expect(editor.locator(":scope > p").first()).toContainText("Bold and linked text");

  await paragraph.click();
  await page.keyboard.press("Shift+F10");
  const menu = page.getByRole("menu", { name: "Block actions" });
  await expect(menu).toBeVisible();
  await expect
    .poll(() => menu.evaluate((element) => element.contains(document.activeElement)))
    .toBe(true);
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();

  await paragraph.hover();
  await page.getByRole("button", { name: "Block actions" }).click({ delay: 600 });
  await page.getByRole("menuitem", { name: "Copy" }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toContain("Bold and linked text");

  await paragraph.hover();
  await page.getByRole("button", { name: "Block actions" }).click({ delay: 600 });
  await page.getByRole("menuitem", { name: "Duplicate" }).click();
  await expect(editor.locator("p").filter({ hasText: "Bold and linked text" })).toHaveCount(2);

  await editor.locator("p").filter({ hasText: "Bold and linked text" }).last().hover();
  await page.getByRole("button", { name: "Block actions" }).click({ delay: 600 });
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await expect(editor.locator("p").filter({ hasText: "Bold and linked text" })).toHaveCount(1);
});

test("opens block actions for a selected atom node with the keyboard", async ({ page }) => {
  const image = page.getByRole("img", { name: "Schema fixture" });

  await image.click();
  const alignment = page.getByRole("radio", { name: "Align image center" });
  await alignment.focus();
  await alignment.press("Space");
  await expect(alignment).toBeChecked();
  await image.click();
  await page.keyboard.press("Shift+F10");
  const actions = page.getByRole("menu", { name: "Block actions" });
  await expect(actions.getByRole("menuitem", { name: "Duplicate" })).toBeVisible();
  await expect(actions.getByRole("menuitem", { name: /align/i })).toHaveCount(0);
});

test("filters and inserts blocks from the slash menu with the keyboard", async ({ page }) => {
  const editor = page.locator(editorSelector);
  const emptyParagraph = editor.locator("p").last();

  await emptyParagraph.click();
  await page.keyboard.type("/h2");
  await expect(page.getByRole("listbox", { name: "Insert block" })).toBeVisible();
  await expect(page.getByRole("option", { name: /Heading 2/ })).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(editor.locator("h2").last()).toBeEmpty();
});

test("transforms paragraph and heading blocks and respects reduced motion", async ({ page }) => {
  const editor = page.locator(editorSelector);
  const paragraph = editor.locator("p").filter({ hasText: "Bold and linked text" });

  await paragraph.click();
  await page.getByRole("button", { name: "Block type: Text" }).click();
  await page.getByRole("menuitemradio", { name: "Heading 2" }).click();

  const heading = editor.locator("h2").filter({ hasText: "Bold and linked text" });
  await expect(heading).toBeVisible();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await heading.click();
  await page.getByRole("button", { name: "Block type: Heading 2" }).click();
  await page.getByRole("menuitemradio", { name: "Text" }).click();
  await expect(editor.locator("p").filter({ hasText: "Bold and linked text" })).toBeVisible();
  await expect(
    editor
      .locator("p")
      .filter({ hasText: "Bold and linked text" })
      .evaluate((element) =>
        element.getAnimations().filter((animation) => animation.playState !== "finished")
      )
  ).resolves.toHaveLength(0);
});

test("changes the code language and preserves it after reload", async ({ page }) => {
  const editor = page.locator(editorSelector);

  await editor.locator("pre").click();
  await page
    .getByRole("toolbar", { name: "Code block settings", exact: true })
    .getByRole("button", { name: "Language", exact: true })
    .click();
  await page.getByRole("menuitemradio", { name: "Python" }).click();
  await expect(editor.locator('pre[data-code-source][data-language="python"]')).toContainText(
    "const stable = true;"
  );

  await page.getByTestId("save-draft").click();
  await page.reload();
  await expect(page.getByTestId("draft-status")).toHaveText("Editor ready");
  await expect(editor.locator('pre[data-code-source][data-language="python"]')).toContainText(
    "const stable = true;"
  );
});

test("opens shortcut help by mouse and keyboard", async ({ page }) => {
  const editor = page.locator(editorSelector);

  await page.getByRole("button", { name: "Shortcuts" }).click();
  await expect(page.getByRole("dialog", { name: "Keyboard shortcuts" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Keyboard shortcuts" })).toBeHidden();
  await expect(page.getByRole("button", { name: "Shortcuts" })).toBeFocused();

  await editor.locator("p").first().click();
  await page.keyboard.press("Meta+/");
  await expect(page.getByRole("dialog", { name: "Keyboard shortcuts" })).toBeVisible();
});

test("edits, formats, saves and recovers a local draft", async ({ page }) => {
  const editor = page.locator(editorSelector);
  const firstParagraph = editor.locator("p").first();

  await firstParagraph.click();
  await page.keyboard.press("End");
  await page.keyboard.type(" persisted browser marker");
  await expect(editor).toContainText("persisted browser marker");

  await page.getByRole("button", { name: /^Block type:/ }).click();
  await page.getByRole("menuitemradio", { name: "Heading 2" }).click();
  await expect(editor.locator("h2")).toContainText("persisted browser marker");

  await page.getByTestId("save-draft").click();
  await expect(page.getByTestId("draft-status")).toHaveText("Draft saved");

  await page.reload();
  await expect(page.getByTestId("draft-status")).toHaveText("Editor ready");
  await expect(page.locator(editorSelector)).toContainText("persisted browser marker");

  await page.getByTestId("clear-editor").click();
  await expect(page.locator(editorSelector)).not.toContainText("persisted browser marker");
  await page.getByTestId("restore-draft").click();
  await expect(page.getByTestId("draft-status")).toHaveText("Draft restored");
  await expect(page.locator(editorSelector)).toContainText("persisted browser marker");
});

test("edits table structure from a single cell by keyboard and pointer", async ({ page }) => {
  const editor = page.locator(editorSelector);
  const table = editor.locator("table");
  await table.getByRole("cell").first().click();
  const trigger = page.getByRole("button", { name: "Row actions", exact: true });
  await expect(trigger).toBeVisible();
  await page.keyboard.press("Alt+F10");
  await expect(trigger).toBeFocused();
  await page.keyboard.press("Enter");
  const menu = page.getByRole("menu", { name: "Row actions", exact: true });
  await expect(menu).toBeVisible();
  const rowCount = await table.getByRole("row").count();
  await menu.getByRole("menuitem", { name: "Insert row below" }).press("Enter");
  await expect(table.getByRole("row")).toHaveCount(rowCount + 1);

  await table.getByRole("cell").first().click();
  await page.getByRole("button", { name: "Column actions", exact: true }).click();
  await expect(page.getByRole("menu", { name: "Column actions", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(editor).toBeFocused();
  await expect(table.locator(".selectedCell")).toHaveCount(rowCount + 1);
  await page.keyboard.press("ControlOrMeta+z");
  await expect(table.getByRole("row")).toHaveCount(rowCount);
});

test("keeps the table row steady during Chinese composition", async ({ page }) => {
  const cell = page.locator(editorSelector).locator("table").getByRole("cell").first();
  await cell.click();
  await page.keyboard.press("End");
  const height = (await cell.boundingBox())!.height;
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.imeSetComposition", { text: "中", selectionStart: 1, selectionEnd: 1 });
  await expect(cell).toContainText("中");
  expect((await cell.boundingBox())!.height).toBeCloseTo(height, 0);
  await cdp.send("Input.insertText", { text: "中文" });
  await expect(cell).toContainText("中文");
  expect((await cell.boundingBox())!.height).toBeCloseTo(height, 0);
});
