import { expect, test, type Page } from "@playwright/test";

const uploadedImage = {
  fileName: "replacement.png",
  originalName: "replacement.png",
  fileUrl: "/odyssey-hero.webp",
  thumbnailUrl: null,
  width: null,
  height: null,
  fileSize: 13,
  fileType: "image/png",
  createdAt: "2026-12-01T12:00:00Z",
};

async function chooseReplacement(page: Page) {
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Replace image", exact: true }).click();
  await (
    await chooser
  ).setFiles({
    name: "replacement.png",
    mimeType: "image/png",
    buffer: Buffer.from("image fixture"),
  });
}

test("a delayed replacement follows its original image while the author edits elsewhere", async ({
  page,
}) => {
  let finish!: () => void;
  const paused = new Promise<void>((resolve) => {
    finish = resolve;
  });
  await page.route("**/api/v1/admin/files/upload", async (route) => {
    await paused;
    await route.fulfill({
      json: {
        code: 200,
        message: "OK",
        data: uploadedImage,
      },
    });
  });
  await page.goto("/test/rich-text?preview=images");
  const editor = page.locator(".ProseMirror[contenteditable=true]");
  const first = editor.getByRole("img", { name: "Hyrule landscape" });
  const second = editor.getByRole("img", { name: "Hyrule artwork" });
  await first.click();
  await chooseReplacement(page);
  await editor
    .locator("p")
    .first()
    .click({ position: { x: 4, y: 4 } });
  await page.keyboard.type("Draft notes.");
  await second.click();
  finish();
  await expect(first).toHaveAttribute("src", "/odyssey-hero.webp");
  await expect(second).toHaveAttribute("src", "/zelda-hero.webp");
  await expect(editor.locator(".ProseMirror-selectednode img")).toHaveAttribute(
    "alt",
    "Hyrule artwork"
  );
  await page.keyboard.press("ControlOrMeta+z");
  await expect(first).toHaveAttribute("src", "/zelda-landscape.jpg");
  await expect(editor).toContainText("Draft notes.");
});

test("repairs a restored draft's missing image on a narrow screen after an upload fails", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  const content = {
    type: "doc",
    content: [
      { type: "paragraph" },
      {
        type: "image",
        attrs: { src: "", alt: "Restored landscape", caption: "Field notes", widthPercent: 65 },
      },
      { type: "paragraph" },
    ],
  };
  await page.route("**/api/v1/admin/posts/editor-drafts/new", (route) =>
    route.fulfill({
      json: {
        code: 200,
        message: "OK",
        data: {
          content,
          postData: { title: "Field notes", slug: "field-notes", content: JSON.stringify(content) },
          revision: "image-repair",
          savedAt: "2026-12-01T12:00:00Z",
        },
      },
    })
  );
  let attempts = 0;
  await page.route("**/api/v1/admin/files/upload", (route) =>
    ++attempts === 1
      ? route.abort("failed")
      : route.fulfill({ json: { code: 200, message: "OK", data: uploadedImage } })
  );
  await page.goto("/test/rich-text?modal=1&postId=new");
  await page.getByRole("button", { name: "Open editor", exact: true }).click();
  const settings = page.getByRole("button", { name: "Open settings" });
  await expect(page.getByRole("button", { name: "Image source missing" })).toBeVisible();
  await settings.click();
  await page.getByRole("button", { name: "Go to media" }).click();
  const bar = page.getByRole("toolbar", { name: "Image actions", exact: true });
  await expect(bar).toBeVisible();
  const bounds = await bar.boundingBox();
  expect(bounds!.x).toBeGreaterThanOrEqual(0);
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(320);
  await chooseReplacement(page);
  await expect(page.getByText("Image upload failed. Try again.", { exact: true })).toBeVisible();
  await chooseReplacement(page);
  const restored = page.getByRole("img", { name: "Restored landscape" });
  await expect(restored).toHaveAttribute("src", "/odyssey-hero.webp");
  await expect(page.locator("figcaption")).toHaveText("Field notes");
  await settings.click();
  await expect(page.getByRole("button", { name: "Publish", exact: true })).toBeEnabled();
});

test("a pasted image replaces its upload placeholder while editing continues elsewhere", async ({
  page,
}) => {
  let finish!: () => void;
  const paused = new Promise<void>((resolve) => {
    finish = resolve;
  });
  await page.route("**/api/v1/admin/files/upload", async (route) => {
    await paused;
    await route.fulfill({ json: { code: 200, message: "OK", data: uploadedImage } });
  });

  await page.goto("/test/rich-text?preview=images");
  const editor = page.locator(".ProseMirror[contenteditable=true]");
  const intro = editor.locator("p").first();
  await intro.click();
  await page.keyboard.press("End");

  const request = page.waitForRequest("**/api/v1/admin/files/upload");
  await editor.evaluate((element) => {
    const clipboardData = new DataTransfer();
    clipboardData.items.add(new File(["image fixture"], "pasted.png", { type: "image/png" }));
    element.dispatchEvent(
      new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData })
    );
  });
  await request;

  const selectedImage = editor.getByRole("img", { name: "Hyrule artwork" });
  await selectedImage.click();
  finish();

  await expect(editor.locator('img[src="/odyssey-hero.webp"]')).toHaveCount(1);
  await expect(editor.getByText("pasted.png")).toHaveCount(0);
  await expect(editor.locator(".ProseMirror-selectednode img")).toHaveAttribute(
    "alt",
    "Hyrule artwork"
  );
});

test("crops and rotates a new WebP copy, preserving the original on undo", async ({ page }) => {
  let webp = false;
  await page.route("**/api/v1/admin/files/upload", (route) => {
    webp = !!route.request().postDataBuffer()?.includes(Buffer.from("WEBP"));
    return route.fulfill({ json: { code: 200, message: "OK", data: uploadedImage } });
  });
  await page.goto("/test/rich-text?preview=images");
  const first = page.getByRole("img", { name: "Hyrule landscape" });
  await first.click();
  await page.getByRole("button", { name: "More image actions" }).click();
  await page.getByRole("menuitem", { name: "Edit image" }).click();
  const canvas = page.locator("canvas[aria-label='Image preview']");
  await expect(page.getByRole("button", { name: "Upload edited image" })).toBeEnabled();
  const width = await canvas.getAttribute("width");
  await page.getByRole("button", { name: "Rotate 90°" }).click();
  await expect(canvas).toHaveAttribute("height", width!);
  await page.getByRole("button", { name: "Square crop" }).click();
  await expect
    .poll(() => canvas.evaluate((el: HTMLCanvasElement) => el.width === el.height))
    .toBe(true);
  await page.getByRole("button", { name: "Upload edited image" }).click();
  await expect(first).toHaveAttribute("src", "/odyssey-hero.webp");
  expect(webp).toBe(true);
  await page.locator(".ProseMirror[contenteditable=true]").press("ControlOrMeta+z");
  await expect(first).toHaveAttribute("src", "/zelda-landscape.jpg");
});
