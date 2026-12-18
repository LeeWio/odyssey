import { expect, test } from "@playwright/test";
import { serveAudio } from "./fixtures/audio";
import { streamPath } from "./fixtures/music";

test.use({ locale: "en-US", actionTimeout: 10000, contextOptions: { reducedMotion: "reduce" } });
const globalAudio = '[data-slot="audio-player-audio"]:not([data-article-audio] audio)';
test.beforeEach(async ({ page }) => {
  await page.route(streamPath, serveAudio);
  await page.route("**/audio-e2e/*.wav", serveAudio);
});

test("article music loops in order and yields to inline audio", async ({ page }) => {
  await page.goto("/single/article-music");
  const audio = page.locator(globalAudio);
  await expect(audio).toHaveAttribute("src", /first.wav/);
  await expect(audio).toHaveJSProperty("paused", false);
  const finish = async () =>
    audio.evaluate((el: HTMLAudioElement) => {
      el.currentTime = el.duration - 0.1;
    });
  await expect
    .poll(() => audio.evaluate((el: HTMLAudioElement) => el.currentTime))
    .toBeGreaterThan(0);
  await finish();
  await expect(audio).toHaveAttribute("src", /second.wav/);
  await expect
    .poll(() => audio.evaluate((el: HTMLAudioElement) => el.currentTime))
    .toBeGreaterThan(0);
  await finish();
  await expect(audio).toHaveAttribute("src", /first.wav/);
  await expect(audio).toHaveJSProperty("paused", false);
  const first = page.getByRole("group", { name: "Field recording", exact: true });
  await first.getByRole("button", { name: "Play", exact: true }).click();
  await expect(audio).toHaveJSProperty("paused", true);
  await expect
    .poll(() => first.locator("audio").evaluate((el: HTMLAudioElement) => el.currentTime))
    .toBeGreaterThan(0);
  await first.locator("audio").evaluate((el: HTMLAudioElement) => {
    el.currentTime = el.duration - 0.1;
  });
  await expect(audio).toHaveJSProperty("paused", false);
  await page.getByRole("button", { name: "Pause · Article music" }).click();
  await expect(audio).toHaveJSProperty("paused", true);
});

test("autoplay denial waits for a gesture without skipping tracks", async ({ page }) => {
  await page.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play;
    let allowed = false;
    document.addEventListener(
      "pointerdown",
      () => {
        allowed = true;
      },
      { once: true, capture: true }
    );
    HTMLMediaElement.prototype.play = function () {
      if (!allowed) return Promise.reject(new DOMException("Blocked", "NotAllowedError"));
      return play.call(this);
    };
  });
  await page.goto("/single/article-music");
  const audio = page.locator(globalAudio);
  await expect(audio).toHaveAttribute("src", /first.wav/);
  await expect(audio).toHaveJSProperty("paused", true);
  await page.getByRole("button", { name: "Play · Article music" }).click();
  await expect(audio).toHaveJSProperty("paused", false);
  await expect(audio).toHaveAttribute("src", /first.wav/);
});

test("skips a broken source once and keeps manual next enabled at the end", async ({ page }) => {
  await page.route("**/first.wav", (route) => route.fulfill({ status: 404 }));
  await page.goto("/single/article-music");
  const audio = page.locator(globalAudio);
  await expect(audio).toHaveAttribute("src", /second.wav/);
  await expect(audio).toHaveJSProperty("paused", false);
  await page.getByRole("button", { name: "Open player", exact: true }).click();
  await page.getByRole("button", { name: /Expand player/ }).click();
  await expect(page.getByRole("button", { name: "Next track" })).toBeEnabled();
});

test("a completely unavailable playlist stops and allows a manual retry", async ({ page }) => {
  let failed = 0;
  await page.route(streamPath, (route) => {
    failed++;
    return route.fulfill({ status: 404 });
  });
  await page.goto("/single/article-music");
  const retry = page.getByRole("button", { name: "Retry · Article music" });
  await expect(retry).toBeVisible();
  expect(failed).toBe(2);
  await page.route(streamPath, serveAudio);
  await retry.click();
  await expect(page.locator(globalAudio)).toHaveJSProperty("paused", false);
});
