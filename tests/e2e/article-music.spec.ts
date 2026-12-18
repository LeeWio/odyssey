import { expect, test, type Page } from "@playwright/test";
import { serveAudio } from "./fixtures/audio";
import { streamPath } from "./fixtures/music";

test.use({ locale: "en-US", actionTimeout: 10000, contextOptions: { reducedMotion: "reduce" } });
const globalAudio = '[data-slot="audio-player-audio"]:not([data-article-audio] audio)';
async function openPlayer(page: Page) {
  const bar = page.getByRole("toolbar", { name: "Article controls" });
  await bar.getByRole("button", { name: "Open player", exact: true }).click();
  const player = page.getByRole("dialog", { name: "Music player" });
  await expect(player).toBeVisible();
  await expect(bar).toBeHidden();
  return player;
}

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
  await page.evaluate(() => scrollTo(0, 0));
  const player = await openPlayer(page);
  await player.getByRole("button", { name: "Pause", exact: true }).click();
  await expect(audio).toHaveJSProperty("paused", true);
});

async function requireGesture(page: Page, allowBridge = false) {
  await page.addInitScript((bridge) => {
    const play = HTMLMediaElement.prototype.play;
    let allowed = false;
    document.addEventListener(
      "pointerdown",
      () => {
        allowed = true;
      },
      { once: true, capture: true }
    );
    if (bridge)
      document.addEventListener("WeixinJSBridgeReady", () => {
        allowed = true;
      });
    HTMLMediaElement.prototype.play = function () {
      this.dataset.playAttempts = String(Number(this.dataset.playAttempts ?? 0) + 1);
      if (!allowed) return Promise.reject(new DOMException("Blocked", "NotAllowedError"));
      return play.call(this);
    };
  }, allowBridge);
}

test("autoplay denial waits for a gesture without skipping tracks", async ({ page }) => {
  await requireGesture(page);
  await page.goto("/single/article-music");
  const audio = page.locator(globalAudio);
  await expect(audio).toHaveAttribute("src", /first.wav/);
  await expect(audio).toHaveJSProperty("paused", true);
  const player = await openPlayer(page);
  await expect(audio).toHaveJSProperty("paused", true);
  await player.getByRole("button", { name: "Play", exact: true }).click();
  await expect(audio).toHaveJSProperty("paused", false);
  await expect(audio).toHaveAttribute("src", /first.wav/);
});

test("skips a broken source once and keeps manual next enabled at the end", async ({ page }) => {
  await page.route("**/first.wav", (route) => route.fulfill({ status: 404 }));
  await page.goto("/single/article-music");
  const audio = page.locator(globalAudio);
  await expect(audio).toHaveAttribute("src", /second.wav/);
  await expect(audio).toHaveJSProperty("paused", false);
  await openPlayer(page);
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
  const player = await openPlayer(page);
  const retry = player.getByRole("button", { name: "Retry", exact: true });
  await expect(retry).toBeVisible();
  expect(failed).toBe(2);
  await page.route(streamPath, serveAudio);
  await retry.click();
  await expect(page.locator(globalAudio)).toHaveJSProperty("paused", false);
});

test("one music control follows the reading bar without stopping the queue", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/single/article-music");
  const bar = page.getByRole("toolbar", { name: "Article controls" });
  const action = bar.getByRole("button", { name: "Open player", exact: true });
  await expect(action).toBeVisible();
  await expect(page.getByRole("button", { name: /· Article music|^Open player$/ })).toHaveCount(1);
  await expect(page.locator(globalAudio)).toHaveJSProperty("paused", false);
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await expect(bar).toBeHidden();
  await expect(page.locator(globalAudio)).toHaveJSProperty("paused", false);
  await page.evaluate(() => scrollTo(0, 0));
  const player = await openPlayer(page);
  await expect(page.locator(globalAudio)).toHaveJSProperty("paused", false);
  await page.keyboard.press("Escape");
  await expect(player).toBeHidden();
  await expect(action).toBeVisible();
  await expect(page.locator(globalAudio)).toHaveJSProperty("paused", false);
});

test("the player queue offers a way back to the article after choosing another list", async ({
  page,
}) => {
  await page.goto("/single/article-music");
  await expect(page.locator(globalAudio)).toHaveJSProperty("paused", false);
  const player = await openPlayer(page);
  await player.getByRole("button", { name: /Expand player/ }).click();
  await player.getByRole("button", { name: "Recently played" }).click();
  await player.getByRole("option", { name: /Quiet Bloom/ }).click();
  const queue = player.getByRole("button", { name: "Play queue" });
  await queue.click();
  await player.getByRole("button", { name: "Switch to article music" }).click();
  await expect(page.locator(globalAudio)).toHaveJSProperty("paused", false);
  await queue.click();
  await expect(player.getByRole("option", { name: /Second track/ })).toBeVisible();
  await expect(player.getByRole("button", { name: "Switch to article music" })).toHaveCount(0);
});

test.describe("direct mobile entry", () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  });

  test("a tap on article text retries denied autoplay once and respects a manual pause", async ({
    page,
  }) => {
    await requireGesture(page);
    await page.goto("/single/article-music");
    const audio = page.locator(globalAudio);
    const paragraph = page.getByText("Notes from the field.", { exact: true });
    await expect(audio).toHaveAttribute("src", /first.wav/);
    await expect(audio).toHaveJSProperty("paused", true);
    await expect(audio).toHaveAttribute("data-play-attempts", "1");
    await paragraph.evaluate((el: HTMLElement) => el.click());
    await expect(audio).toHaveAttribute("data-play-attempts", "1");
    await expect(audio).toHaveJSProperty("paused", true);
    await paragraph.tap();
    await expect(audio).toHaveJSProperty("paused", false);
    await expect
      .poll(() => audio.evaluate((el: HTMLAudioElement) => el.currentTime))
      .toBeGreaterThan(0);
    await expect(audio).toHaveAttribute("src", /first.wav/);
    await page.evaluate(() => scrollTo(0, 0));
    const player = await openPlayer(page);
    await player.getByRole("button", { name: "Pause", exact: true }).tap();
    await page.keyboard.press("Escape");
    await paragraph.tap();
    await expect(audio).toHaveJSProperty("paused", true);
  });

  for (const allowBridge of [true, false]) {
    test(`WeChat readiness retries once when playback is ${allowBridge ? "allowed" : "still blocked"}`, async ({
      page,
    }) => {
      await requireGesture(page, allowBridge);
      await page.goto("/single/article-music");
      const audio = page.locator(globalAudio);
      await expect(audio).toHaveAttribute("data-play-attempts", "1");
      await page.evaluate(() => {
        Object.assign(window, { WeixinJSBridge: {} });
        document.dispatchEvent(new Event("WeixinJSBridgeReady"));
      });
      await expect(audio).toHaveAttribute("data-play-attempts", "2");
      await expect(audio).toHaveJSProperty("paused", !allowBridge);
      await page.evaluate(() => document.dispatchEvent(new Event("WeixinJSBridgeReady")));
      await expect(audio).toHaveAttribute("data-play-attempts", "2");
      await page.getByText("Notes from the field.", { exact: true }).tap();
      await expect(audio).toHaveJSProperty("paused", false);
      await expect(audio).toHaveAttribute("data-play-attempts", allowBridge ? "2" : "3");
      await expect(audio).toHaveAttribute("src", /first.wav/);
    });
  }

  test("playing inline audio cancels a blocked soundtrack", async ({ page }) => {
    await requireGesture(page);
    await page.goto("/single/article-music");
    const audio = page.locator(globalAudio);
    await expect(audio).toHaveAttribute("data-play-attempts", "1");
    const clip = page.getByRole("group", { name: "Field recording", exact: true });
    await clip.getByRole("button", { name: "Play", exact: true }).tap();
    await expect
      .poll(() => clip.locator("audio").evaluate((el: HTMLAudioElement) => el.currentTime))
      .toBeGreaterThan(0);
    await page.getByText("Notes from the field.", { exact: true }).tap();
    await expect(audio).toHaveAttribute("data-play-attempts", "1");
    await expect(audio).toHaveJSProperty("paused", true);
    await expect(clip.locator("audio")).toHaveJSProperty("paused", false);
  });

  test("a tap cannot enable article music when the reader opted out", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("odyssey_article_music", "off"));
    await page.goto("/single/article-music");
    const audio = page.locator(globalAudio);
    await expect(audio).toHaveAttribute("src", /first.wav/);
    await page.getByText("Notes from the field.", { exact: true }).tap();
    await expect(audio).toHaveJSProperty("paused", true);
  });
});
