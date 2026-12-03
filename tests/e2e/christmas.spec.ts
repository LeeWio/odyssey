import { expect, test } from "@playwright/test";
import { stat } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

test("the Christmas download is served as the standalone HTML attachment @smoke", async ({
  request,
}) => {
  const attachment = await request.head("/christmas/download");
  expect(attachment.status()).toBe(200);
  expect(attachment.headers()["content-disposition"]).toBe('attachment; filename="christmas.html"');
  expect(attachment.headers()["content-type"]).toContain("text/html");
  expect(Number(attachment.headers()["content-length"])).toBe(
    (await stat(resolve("public/christmas/index.html"))).size
  );

  const playback = await request.head("/christmas");
  expect(playback.status()).toBe(200);
  expect(playback.headers()["content-disposition"]).toBeUndefined();
  expect(playback.headers()["etag"]).toBe(attachment.headers()["etag"]);
});

test("the Christmas page starts by itself and offers a looping soundtrack @smoke", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const response = await page.goto("/christmas/");
  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle(/极光圣诞树/);
  await expect(page.getByRole("button")).toHaveCount(0);
  await expect(page.locator("#countdown-label")).toHaveText("本轮演出剩余 00:00");
  await expect(page.locator("#greeting")).toContainText("来自 wei.li 来信");
  await expect(page.locator("#music")).toHaveJSProperty("loop", true);
  await expect(page.locator("#music")).toHaveAttribute("src", /^data:audio\/mp4;base64,/);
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
  await expect(film).toHaveJSProperty("videoWidth", 450);
  await expect(film).toHaveJSProperty("videoHeight", 800);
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
  await expect(film).toHaveJSProperty("videoWidth", 960);
  await expect(film).toHaveJSProperty("videoHeight", 540);
  await expect(film).toHaveJSProperty("paused", false);
  await expect
    .poll(() => film.evaluate((el) => (el as HTMLVideoElement).currentTime))
    .toBeGreaterThan(15);
});

test("the complete HTML plays offline from a file URL", async ({ page, context }) => {
  await context.setOffline(true);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const remoteRequests: string[] = [];
  page.on("request", (request) => {
    if (/^https?:/.test(request.url())) remoteRequests.push(request.url());
  });
  await page.goto(pathToFileURL(resolve("public/christmas/index.html")).href);
  await expect(page.getByRole("timer")).toHaveText("本轮演出剩余 00:00");
  await expect
    .poll(() =>
      page.evaluate(() => {
        const film = document.querySelector<HTMLVideoElement>("#film")!;
        return film.hidden
          ? document.querySelector<HTMLElement>("#greeting")!.style.opacity === "1"
          : film.currentTime >= 60;
      })
    )
    .toBe(true);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.locator("main").click({ position: { x: 120, y: 280 } });
  await expect
    .poll(() => page.locator("#music").evaluate((el: HTMLAudioElement) => el.currentTime))
    .toBeGreaterThan(0);
  expect(remoteRequests).toEqual([]);
});

test.describe("offline video without scripting", () => {
  test.use({ javaScriptEnabled: false, offline: true, viewport: { width: 390, height: 844 } });
  test("the embedded portrait film is playable", async ({ page }) => {
    await page.goto(pathToFileURL(resolve("public/christmas/index.html")).href);
    const video = page.locator("#backup-film video");
    await expect(video).toBeVisible();
    await expect(video).toHaveJSProperty("videoWidth", 450);
    await expect(video).toHaveJSProperty("videoHeight", 800);
    await expect
      .poll(() => video.evaluate((el: HTMLVideoElement) => el.currentTime))
      .toBeGreaterThan(0);
  });
});
