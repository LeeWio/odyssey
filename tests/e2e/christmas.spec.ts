import { expect, test } from "@playwright/test";

test("the Christmas page starts by itself and offers a looping soundtrack @smoke", async ({
  page,
  request,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const response = await page.goto("/christmas/");
  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle(/极光圣诞树/);
  await expect(page.getByRole("button")).toHaveCount(0);
  await expect(page.locator("#countdown-label")).toHaveText("本轮演出剩余 00:00");
  await expect(page.locator("#greeting")).toContainText("来自 wei.li 来信");
  await expect(page.locator("#music")).toHaveJSProperty("loop", true);
  const videoUrl = await page
    .locator("#film source")
    .last()
    .evaluate((source) => (source as HTMLSourceElement).src);
  const media = await request.get(videoUrl, { headers: { Range: "bytes=0-31" } });
  expect(media.status()).toBe(206);
  expect(media.headers()["content-type"]).toContain("video/mp4");
  await expect
    .poll(() =>
      page.evaluate(() => {
        const film = document.querySelector<HTMLVideoElement>("#film")!;
        if (!film.hidden) return film.paused && film.currentTime >= 60;
        return getComputedStyle(document.querySelector("#greeting")!).opacity === "1";
      })
    )
    .toBe(true);
});

test("the silent film starts automatically and reframes when the phone rotates", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      value(this: HTMLCanvasElement, type: string, ...args: unknown[]) {
        return type === "webgl" ? null : Reflect.apply(original, this, [type, ...args]);
      },
    });
  });
  await page.goto("/christmas");
  const film = page.locator("#film");
  await expect(film).toBeVisible();
  await expect(film).toHaveJSProperty("muted", true);
  await expect(film).toHaveJSProperty("loop", true);
  await expect(film).toHaveAttribute("src", /performance-portrait\.mp4$/);
  const countdown = await page.locator("#countdown").boundingBox();
  expect(countdown?.x).toBeGreaterThan(195);
  expect(countdown?.y).toBe(16);
  await expect
    .poll(() => film.evaluate((el) => (el as HTMLVideoElement).currentTime))
    .toBeGreaterThan(0);

  await film.evaluate((el) => {
    (el as HTMLVideoElement).currentTime = 15;
  });
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(film).toHaveAttribute("src", /performance\.mp4$/);
  await expect(film).toHaveJSProperty("paused", false);
  await expect
    .poll(() => film.evaluate((el) => (el as HTMLVideoElement).currentTime))
    .toBeGreaterThan(15);
});
