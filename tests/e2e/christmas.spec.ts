import { expect, test } from "@playwright/test";

test("the Christmas link serves the standalone experience and its scoped assets @smoke", async ({
  page,
  request,
}) => {
  const response = await page.goto("/christmas/");
  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle(/极光圣诞树/);
  await expect(page.getByRole("button", { name: "点击点亮圣诞树" })).toBeVisible();
  await expect(page.locator("#greeting")).toContainText("来自 wei.li 来信");

  const videoUrl = await page.locator("#film").evaluate((video) => (video as HTMLVideoElement).src);
  const media = await request.get(videoUrl, { headers: { Range: "bytes=0-31" } });
  expect(media.status()).toBe(206);
  expect(media.headers()["content-type"]).toContain("video/mp4");
});

test("the invitation still starts the film when WebGL is unavailable", async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      value(this: HTMLCanvasElement, type: string, ...args: unknown[]) {
        return type === "webgl" ? null : Reflect.apply(original, this, [type, ...args]);
      },
    });
  });
  await page.goto("/christmas");
  await page.getByRole("button", { name: "点击点亮圣诞树" }).click();
  await expect(page.locator("#film")).toBeVisible();
  await expect(page.locator("#invitation")).toBeHidden();
});
