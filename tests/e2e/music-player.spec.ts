import { expect, test, type Page } from "@playwright/test";
import { serveAudio } from "./fixtures/audio";

import { catalogPath as chart, streamPath as stream, track, catalog } from "./fixtures/music";
test.use({ locale: "en-US" });

async function waitForCapsule(page: Page) {
  const sheet = page.getByRole("dialog", { name: "Music player" });
  await expect(sheet).toHaveCSS("height", "64px");
  await expect(sheet).toHaveAttribute("data-expanded", "false");
  await expect
    .poll(() =>
      sheet.evaluate((el) => {
        const box = el.getBoundingClientRect();
        return [box.x + box.width / 2, innerHeight - box.bottom];
      })
    )
    .toEqual([page.viewportSize()!.width / 2, 16]);
}

test("the player opens as a capsule and closing it keeps the same audio playing", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  let requests = 0;
  await page.route(chart, (route) => {
    requests++;
    return route.fulfill({ json: catalog });
  });
  const streams: string[] = [];
  await page.route(stream, (route) => {
    streams.push(route.request().url());
    return serveAudio(route);
  });
  await page.goto("/about", { waitUntil: "domcontentloaded" });
  const open = page.getByRole("button", { name: "Music player", exact: true });
  await expect(open).toBeVisible();
  expect(requests).toBe(0);
  await open.click();
  await waitForCapsule(page);
  const sheet = page.getByRole("dialog", { name: "Music player" });
  await expect(sheet.getByText(track.title)).toBeVisible();
  await expect(sheet.getByText(track.artist)).toBeVisible();
  await expect(sheet).toHaveCSS("height", "64px");
  await expect(sheet).toHaveCSS("width", "320px");
  await expect(sheet.getByRole("tablist")).toHaveCount(0);
  const audio = page.locator('[data-slot="audio-player-audio"]');
  await expect(audio).toHaveCount(1);
  expect(streams).toEqual([]);
  const time = () => audio.evaluate((el: HTMLAudioElement) => el.currentTime);
  await sheet.getByRole("button", { name: "Play", exact: true }).click();
  await expect.poll(time).toBeGreaterThan(0);
  expect(streams[0]).toContain("/first.wav");
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  const elapsed = await time();
  await expect.poll(time).toBeGreaterThan(elapsed + 0.2);
  await page.keyboard.press("Control+Alt+m");
  await waitForCapsule(page);
  await sheet.getByRole("button", { name: "Pause" }).click();
  await expect(audio).toHaveJSProperty("paused", true);
  await sheet.getByRole("button", { name: "Play", exact: true }).press("Enter");
  await audio.evaluate((el: HTMLAudioElement) => {
    el.currentTime = el.duration - 0.15;
  });
  await expect(sheet.getByText("Second track")).toBeVisible();
  await expect.poll(time).toBeGreaterThan(0.1);
  await expect(audio).toHaveJSProperty("paused", false);
  expect(streams.at(-1)).toContain("/second.wav");
  await page.keyboard.press("Control+Alt+m");
  await expect(sheet).toBeHidden();
  expect(requests).toBe(1);
  expect(errors).toEqual([]);
});

test("hover keeps both labels above the expand button across theme changes", async ({ page }) => {
  await page.route(chart, (route) => route.fulfill({ json: catalog }));
  await page.goto("/about", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Music player", exact: true }).click();
  await waitForCapsule(page);
  const panel = page.getByRole("dialog", { name: "Music player" });
  const expand = panel.getByRole("button", { name: /Expand player/ });
  await expand.hover();
  await expect(expand).toHaveAttribute("data-hovered", "true");

  for (const mode of ["light", "dark"]) {
    await page.evaluate((value) => {
      window.dispatchEvent(
        new StorageEvent("storage", { key: "odyssey_theme_mode", newValue: value })
      );
    }, mode);
    await expect(page.locator("html")).toHaveAttribute("data-theme", `glass-${mode}`);
    await expect
      .poll(() => panel.evaluate((el) => el.closest("[data-theme]") === document.documentElement))
      .toBe(true);
    for (const label of [track.title, track.artist]) {
      const line = panel.getByText(label);
      await expect(line).toBeVisible();
      // Visibility alone does not detect an opaque hover layer painted over the text.
      expect(
        await line.evaluate((el) => {
          const box = el.getBoundingClientRect();
          const original = el.style.pointerEvents;
          el.style.pointerEvents = "auto";
          const top = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
          el.style.pointerEvents = original;
          return top === el;
        })
      ).toBe(true);
    }
  }
  const title = await panel.getByText(track.title).boundingBox();
  await page.mouse.click(title!.x + title!.width / 2, title!.y + title!.height / 2);
  await expect(panel).toHaveAttribute("data-expanded", "true");
});

test("buffering keeps the controls still and can be cancelled", async ({ page }) => {
  await page.route(chart, (route) => route.fulfill({ json: catalog }));
  await page.route(stream, () => {});
  await page.goto("/about", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Music player", exact: true }).click();
  const sheet = page.getByRole("dialog", { name: "Music player" });
  await waitForCapsule(page);
  const title = sheet.getByText(track.title);
  const rect = await title.boundingBox();
  const waveform = sheet.getByRole("img", { name: "Loading music" });
  await expect(waveform).toHaveCount(0);
  await sheet.getByRole("button", { name: "Play", exact: true }).click();
  await expect(waveform).toBeVisible();
  expect(await title.boundingBox()).toEqual(rect);
  await sheet.getByRole("button", { name: "Pause" }).click();
  await expect(waveform).toHaveCount(0);
  await page.mouse.click(30, 100);
  await expect(sheet).toBeHidden();
});

test.describe("touch", () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 320, height: 650 },
  });

  test("fits long titles and recovers from catalog and stream failures", async ({ page }) => {
    const longTitle = "A very long track title that must stay on one line";
    await page.emulateMedia({ reducedMotion: "reduce" });
    let fail = true;
    await page.route(chart, (route) =>
      fail
        ? route.fulfill({ status: 503 })
        : route.fulfill({ json: { ...catalog, data: [{ ...track, title: longTitle }] } })
    );
    await page.route(stream, (route) => route.fulfill({ status: 404 }));
    await page.goto("/about", { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "Music player", exact: true }).tap();
    const sheet = page.getByRole("dialog", { name: "Music player" });
    await expect(sheet.getByText("Music unavailable")).toBeVisible();
    fail = false;
    const retry = sheet.getByRole("button", { name: "Retry" });
    await retry.tap();
    await expect(sheet.getByText(longTitle)).toBeVisible();
    await expect(sheet).toHaveCSS("width", "288px");
    await expect(sheet).toHaveCSS("height", "64px");
    expect(await sheet.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    const play = sheet.getByRole("button", { name: "Play", exact: true });
    await expect(play).toHaveCSS("width", "40px");
    await play.tap();
    await expect(sheet.getByText("Playback failed. Try again.")).toBeVisible();
    await page.route(stream, serveAudio);
    await retry.tap();
    await expect(sheet.getByText(track.artist)).toBeVisible();
    await expect
      .poll(() => page.locator("audio").evaluate((el: HTMLAudioElement) => el.currentTime))
      .toBeGreaterThan(0);
    await sheet.getByRole("button", { name: "Pause" }).tap();
    await expect(play).toBeVisible();
  });
});

test("keeps the bottom edge fixed while expanding and collapsing the same player", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const artwork = { "480x480": "https://example.test/cover.webp" };
  await page.route(artwork["480x480"], (route) => route.fulfill({ path: "public/music.webp" }));
  await page.route(chart, (route) =>
    route.fulfill({ json: { ...catalog, data: [{ ...track, cover: artwork["480x480"] }] } })
  );
  await page.route(stream, serveAudio);
  await page.goto("/about", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Music player", exact: true }).click();
  await waitForCapsule(page);
  const panel = page.getByRole("dialog", { name: "Music player" });
  const button = (name: string) => panel.getByRole("button", { name, exact: true });
  const expand = panel.getByRole("button", { name: /Expand player/ });
  const audio = page.locator("audio");
  await button("Play").click();
  await expect
    .poll(() => audio.evaluate((a: HTMLAudioElement) => a.currentTime))
    .toBeGreaterThan(0);
  const cover = panel.locator('[data-player-part="artwork"] > div');
  const image = cover.locator("[data-player-artwork]");
  await expect(image.locator("img")).toHaveAttribute("data-loaded", "true");
  await expect(cover).toHaveCSS("width", "40px");
  const nodes = await panel.evaluateHandle((root) => [
    root,
    root.querySelector('[data-player-part="artwork"] > div'),
    root.querySelector("[data-player-artwork] img"),
    root.querySelector('[data-slot="audio-player-title"]'),
    root.querySelector('[data-slot="audio-player-description"]'),
    root.querySelector('[data-slot="audio-player-play-button"]'),
    document.querySelector("audio"),
  ]);
  const checkNodes = async () =>
    expect(await nodes.evaluate((items) => items.every((item) => item?.isConnected))).toBe(true);
  const dock = await panel.evaluateHandle((el) => {
    const initial = el.getBoundingClientRect();
    const drift = { bottom: 0, centerX: 0 };
    const observer = new ResizeObserver(() => {
      const box = el.getBoundingClientRect();
      drift.bottom = Math.max(drift.bottom, Math.abs(box.bottom - initial.bottom));
      drift.centerX = Math.max(drift.centerX, Math.abs(box.x + box.width / 2 - innerWidth / 2));
    });
    observer.observe(el);
    return { observer, drift };
  });
  await expand.click();
  await expect(panel).toHaveCSS("width", "370px");
  await expect(panel).toHaveCSS("height", "420px");
  await expect(button("Pause")).toHaveCSS("width", "52px");
  await expect(cover.locator("img")).toHaveCount(1);
  await expect(image).toHaveCSS("filter", /blur\([1-9]/);
  await expect.poll(() => cover.boundingBox()).toEqual(await panel.boundingBox());
  await checkNodes();
  const bounds = await panel.boundingBox();
  const play = await button("Pause").boundingBox();
  expect(bounds!.x + bounds!.width / 2).toEqual(page.viewportSize()!.width / 2);
  expect(bounds!.y + bounds!.height).toEqual(page.viewportSize()!.height - 16);
  expect(play!.x + play!.width / 2).toEqual(page.viewportSize()!.width / 2);
  await button("Collapse player").click();
  await waitForCapsule(page);
  await expect(button("Pause")).toHaveCSS("width", "40px");
  await expect(cover).toHaveCSS("width", "40px");
  await expect(image).toHaveCSS("filter", "blur(0px)");
  await expect(expand).toBeFocused();
  await checkNodes();
  await expand.press("Enter");
  await expect(panel).toHaveAttribute("data-expanded", "true");
  await page.keyboard.press("Escape");
  await waitForCapsule(page);
  await checkNodes();
  const drift = await dock.evaluate(({ observer, drift }) => {
    observer.disconnect();
    return drift;
  });
  expect(drift.bottom).toBeLessThan(1);
  expect(drift.centerX).toBeLessThan(1);
  await expect(audio).toHaveCount(1);
  await expect(audio).toHaveJSProperty("paused", false);
  expect(errors).toEqual([]);
});

test("seeks, saves and switches the existing queue with reduced motion", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 600 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route(chart, (route) => route.fulfill({ json: catalog }));
  await page.route(stream, serveAudio);
  await page.goto("/about", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Music player", exact: true }).click();
  const panel = page.getByRole("dialog", { name: "Music player" });
  const button = (name: string) => panel.getByRole("button", { name, exact: true });
  await panel.getByRole("button", { name: /Expand player/ }).press("Enter");
  await expect(panel).toHaveCSS("height", "420px");
  await expect(panel).toHaveCSS("width", "304px");
  await expect(button("Collapse player")).toBeFocused();
  await button("Shuffle").press("Space");
  await expect(button("Shuffle")).toHaveAttribute("aria-pressed", "true");
  await button("Shuffle").click();
  await expect(button("Shuffle")).toHaveAttribute("aria-pressed", "false");
  await button("Save track").click();
  await expect(button("Unsave track")).toHaveAttribute("aria-pressed", "true");
  await button("Play").click();
  await expect
    .poll(() => page.locator("audio").evaluate((a: HTMLAudioElement) => a.currentTime))
    .toBeGreaterThan(0);
  await button("Pause").click();
  const wave = panel.getByRole("group", { name: "Playback position" });
  const slider = wave.getByRole("slider");
  const box = (await wave.boundingBox())!;
  expect(box.width).toBeCloseTo(304 - 56, 0);
  const time = () => page.locator("audio").evaluate((audio: HTMLAudioElement) => audio.currentTime);
  await page.mouse.click(box.x + box.width / 4, box.y + box.height / 2);
  await expect.poll(time).toBeCloseTo(4, 0);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.76, box.y + box.height / 2, { steps: 8 });
  await expect(panel.getByText("0:12", { exact: true })).toBeVisible();
  expect(await time()).toBeCloseTo(4, 0);
  await page.mouse.up();
  await expect.poll(time).toBeCloseTo(12, 0);
  await expect(page.locator("audio")).toHaveJSProperty("paused", true);
  await slider.press("Home");
  await expect.poll(time).toBe(0);
  await slider.press("ArrowRight");
  await expect
    .poll(() => page.locator("audio").evaluate((a: HTMLAudioElement) => a.currentTime))
    .toBeCloseTo(5, 0);
  await button("Next track").click();
  await expect(panel.getByText("Second track")).toBeVisible();
  await button("Previous track").click();
  await expect(panel.getByText(track.title)).toBeVisible();
  await button("Play queue").click();
  await panel.getByRole("option", { name: "Second track" }).click();
  await expect(panel.getByRole("listbox")).toHaveCount(0);
  await expect(panel.getByText("Second track")).toBeVisible();
  await page.keyboard.press("Escape");
  await waitForCapsule(page);
  await expect(panel.getByText("Second track")).toBeVisible();
});

test("adapts to landscape and leaves page controls interactive", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 720 });
  await page.route(chart, (route) => route.fulfill({ json: catalog }));
  await page.goto("/about", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Music player", exact: true }).click();
  const panel = page.getByRole("dialog", { name: "Music player" });
  await panel.getByRole("button", { name: /Expand player/ }).click();
  await expect(panel).toHaveCSS("height", "420px");
  await page.setViewportSize({ width: 640, height: 320 });
  await expect(panel).toHaveCSS("height", "296px");
  const backdrop = panel.locator('[data-player-part="artwork"] > div');
  await expect.poll(() => backdrop.boundingBox()).toEqual(await panel.boundingBox());
  await expect(panel).toBeInViewport({ ratio: 1 });
  await expect(panel.getByRole("button", { name: "Play", exact: true })).toBeInViewport({
    ratio: 1,
  });
  await page.getByRole("button", { name: "Switch language" }).click();
  await waitForCapsule(page);
  await expect(page.getByRole("button", { name: "Switch language" })).toHaveAttribute(
    "aria-expanded",
    "true"
  );
});

test("volume, article preference, lyrics and playback position survive normal use", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route(chart, (route) =>
    route.fulfill({ json: { ...catalog, data: [{ ...track, lyricsKey: "first.wav" }] } })
  );
  await page.route("**/api/v1/public/music/lyrics/first.wav", (route) =>
    route.fulfill({
      json: { code: 200, message: "OK", data: "[00:00.00]First line\n[00:08.00]Second line" },
    })
  );
  await page.route(stream, serveAudio);
  await page.goto("/about");
  await page.getByRole("button", { name: "Music player", exact: true }).click();
  const panel = page.getByRole("dialog", { name: "Music player" });
  const button = (name: string) => panel.getByRole("button", { name, exact: true });
  await panel.getByRole("button", { name: /Expand player/ }).click();
  await button("Play").click();
  const audio = page.locator("audio");
  await expect
    .poll(() => audio.evaluate((el: HTMLAudioElement) => el.currentTime))
    .toBeGreaterThan(0);
  await button("Lyrics").click();
  await button("Second line").click();
  await expect
    .poll(() => audio.evaluate((el: HTMLAudioElement) => el.currentTime))
    .toBeGreaterThanOrEqual(8);
  await button("Playback settings").click();
  await button("Mute").click();
  await expect(audio).toHaveJSProperty("volume", 0);
  const autoplay = panel.getByRole("switch", { name: "Autoplay article music" });
  await panel.getByText("Autoplay article music", { exact: true }).click();
  await expect(autoplay).not.toBeChecked();
  await button("Pause").click();
  await page.reload();
  await expect(audio).toHaveJSProperty("paused", true);
  await expect(audio).toHaveJSProperty("volume", 0);
  await expect
    .poll(() => audio.evaluate((el: HTMLAudioElement) => el.currentTime))
    .toBeGreaterThanOrEqual(8);
  await page.goto("/single/article-music");
  await expect(
    page
      .getByRole("toolbar", { name: "Article controls" })
      .getByRole("button", { name: "Open player" })
  ).toBeVisible();
  await expect(page.locator("audio").last()).toHaveJSProperty("paused", true);
});
