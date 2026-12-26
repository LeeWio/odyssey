import { test, expect, type Page } from "@playwright/test";
test.use({ locale: "en-US", contextOptions: { reducedMotion: "reduce" }, actionTimeout: 9000 });
const button = (p: Page, name: string) => p.getByRole("button", { name, exact: true });
async function open(page: Page) {
  await page.goto("/test/rich-text?modal=1");
  await button(page, "Open editor").click();
  const body = page.locator(".tiptap[contenteditable=true]");
  await body.click();
  return body;
}
test("keeps Mermaid source in the editor and only the diagram in the article preview", async ({
  page,
}) => {
  const body = await open(page);
  await page.keyboard.type("/mermaid");
  await page.getByRole("option", { name: /Mermaid diagram/ }).click();
  await expect(body).toContainText("flowchart LR");
  await expect(body.locator("pre[data-code-source]")).toBeVisible();
  await expect(body.locator("[data-mermaid-preview], [data-reading-diagram]")).toHaveCount(0);
  await button(page, "Preview").click();
  const article = page.getByRole("article", { name: "Preview" });
  const diagram = article.getByRole("img", { name: "Rendered diagram" });
  await expect(diagram).toBeVisible({ timeout: 20000 });
  await expect
    .poll(() => diagram.evaluate((node) => (node as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(0);
  // Tiptap retains hidden NodeViewContent to preserve the original document.
  await expect(article.locator("pre:visible")).toHaveCount(0);
  await expect(article).not.toContainText("flowchart LR", { useInnerText: true });
  const current = await diagram.getAttribute("src");
  const light = button(page, "Light");
  await (
    (await light.getAttribute("aria-pressed")) === "true" ? button(page, "Dark") : light
  ).click();
  await expect(diagram).not.toHaveAttribute("src", current!);
  await expect(article.locator("pre:visible")).toHaveCount(0);
  await button(page, "Back to editor").click();
  await expect(body.locator("pre[data-code-source]")).toContainText("flowchart LR");
});
test("validates the gallery before replacing slash text and uploads in order", async ({ page }) => {
  let uploads = 0;
  await page.route("**/api/v1/admin/files/upload", (route) => {
    uploads++;
    const name = route.request().postDataBuffer()?.includes(Buffer.from("zelda-hero.webp"))
      ? "zelda-hero.webp"
      : "zelda-landscape.jpg";
    return route.fulfill({
      json: {
        code: 200,
        message: "OK",
        data: {
          fileUrl: "/" + name,
          fileName: name,
          originalName: name,
          thumbnailUrl: null,
          width: null,
          height: null,
          fileSize: 200,
          fileType: "image/jpeg",
          createdAt: "2026-12-01T00:00:00Z",
        },
      },
    });
  });
  const body = await open(page);
  await page.keyboard.type("Before /gallery");
  async function choose(files: string[]) {
    const chooser = page.waitForEvent("filechooser");
    await page.getByRole("option", { name: /Image gallery/ }).click();
    await (await chooser).setFiles(files);
  }
  await choose(["public/zelda-hero.webp"]);
  await expect(page.getByText(/Choose 2–12/)).toBeVisible();
  await expect(body).toHaveText("Before /gallery");
  expect(uploads).toBe(0);
  await body.press("ControlOrMeta+a");
  await page.keyboard.type("Before /gallery");
  await choose(["public/zelda-hero.webp", "public/zelda-landscape.jpg"]);
  const pictures = body.locator('[data-type="column"] img');
  await expect(pictures).toHaveCount(2);
  await expect(pictures.first()).toHaveAttribute("src", "/zelda-hero.webp");
  await expect(pictures.last()).toHaveAttribute("src", "/zelda-landscape.jpg");
  await expect(body).toContainText("Before");
  await expect(body).not.toContainText("/gallery");
  expect(uploads).toBe(2);
  await body.press("ControlOrMeta+z");
  await expect(body).toHaveText("Before /gallery");
  await body.press("ControlOrMeta+Shift+z");
  await expect(pictures).toHaveCount(2);
  expect(uploads).toBe(2);
});

test("moves the code menu below a diagram close to the phone toolbar", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const body = await open(page);
  await page.keyboard.type("Intro");
  await body.press("Enter");
  await page.keyboard.type("/mermaid");
  await page.getByRole("option", { name: /Mermaid diagram/ }).click();
  await body.locator("pre[data-code-source]").click();
  const menu = page.getByRole("toolbar", { name: "Code block settings", exact: true });
  await menu.getByRole("radio", { name: "Preview", exact: true }).click();
  const diagram = body.locator("[data-mermaid-preview]");
  await expect(diagram.locator("svg")).toBeVisible({ timeout: 20000 });
  await expect(body.locator("pre[data-code-source]")).toBeHidden();
  await expect(menu).toBeVisible();
  await expect
    .poll(async () => {
      const bar = await menu.boundingBox();
      const image = await diagram.boundingBox();
      return !!bar && !!image && bar.y >= image.y + image.height && bar.y + bar.height <= 844;
    })
    .toBe(true);
  const after = body.locator(":scope > p").last();
  await after.click();
  await page.keyboard.type("Continue writing");
  await expect(after).toHaveText("Continue writing");
});
