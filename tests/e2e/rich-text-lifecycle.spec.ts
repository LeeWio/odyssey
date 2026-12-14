import { expect, test } from "@playwright/test";

test("switches controlled documents and reports value changes", async ({ page }) => {
  await page.goto("/test/rich-text?preview=lifecycle", { waitUntil: "domcontentloaded" });
  const editor = page.locator('.ProseMirror[contenteditable="true"]');

  await expect(editor).toContainText("春日徒步计划");
  await page.getByTestId("lifecycle-second").click();
  await expect(editor).toContainText("秋夜写作提纲");
  await expect(editor).not.toContainText("春日徒步计划");
  await expect(page.getByTestId("lifecycle-status")).toHaveText("已切换到秋夜写作提纲");

  await editor.click();
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.insertText(" 新增一段");
  await expect(editor).toContainText("新增一段");
  await expect(page.getByTestId("lifecycle-status")).toHaveText(/已同步 \d+ 个字符/);

  await page.getByTestId("lifecycle-first").click();
  await expect(editor).toContainText("春日徒步计划");
  await expect(editor).not.toContainText("新增一段");
});

test("renders JSON revision bodies as readable side-by-side previews", async ({ page }) => {
  await page.goto("/test/rich-text?preview=revision", { waitUntil: "domcontentloaded" });
  const comparison = page.getByRole("region", { name: "Version comparison" });

  const bodySource = comparison.getByRole("region", { name: "Body source" });
  await expect(bodySource.getByText("From version 2")).toBeVisible();
  await expect(bodySource.getByText("To version 3")).toBeVisible();
  await expect(comparison.getByText("上一版正文")).toBeVisible();
  await expect(comparison.getByRole("heading", { name: "当前版本", exact: true })).toBeVisible();
  await expect(comparison).not.toContainText('"type":"doc"');
});
