import { expect, test, type Page } from "@playwright/test";

import { serveAudio } from "./fixtures/audio";

test.use({ locale: "zh-CN" });

async function openBadges(page: Page) {
  await page.goto("/#lately");
  const list = page.getByRole("list", { name: "此时此刻" });
  await expect(list).toHaveAttribute("data-ready", "true");
  await list.evaluate((node) => node.scrollIntoView({ block: "center", behavior: "instant" }));
  await expect(list.getByRole("button", { name: /翻到背面/ })).toHaveCount(5);
  return list;
}

test("lanyard flips with keyboard and pointer and exposes only the active face", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const list = await openBadges(page);
  const front = list.getByRole("button", { name: "翻到背面 · Music" });
  const back = list.getByRole("button", { name: "翻回正面 · Music" });
  await front.press("Enter");
  await expect(back).toBeFocused();
  await expect(front).toHaveCount(0);
  await back.press("Space");
  await expect(front).toBeFocused();
  await list.getByText("每天都在听").click();
  await expect(back).toBeVisible();
  await back.click();
  await expect(front).toBeVisible();
});

test("dragging a lanyard swings the badge without flipping it", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const list = await openBadges(page);
  const badge = list.locator('[data-face="front"]').nth(2);
  await expect(badge).toBeInViewport({ ratio: 0.9 });
  const box = (await badge.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(badge).toHaveCSS("cursor", "grab");
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 130, y, { steps: 12 });
  await expect
    .poll(async () => {
      const moved = (await badge.boundingBox())!;
      return moved.x + moved.width / 2 - x;
    })
    .toBeGreaterThan(45);
  await page.mouse.up();
  await expect(badge).not.toHaveAttribute("inert", "");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(async () => (await badge.boundingBox())!.x).toBeCloseTo(box.x, 0);
});

test("mobile lanyard scrolls within the page and fits both faces across themes", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const list = await openBadges(page);
  await expect(list).toHaveCSS("overflow-x", "auto");
  await list.getByRole("button").last().focus();
  await expect(list.locator('[data-face="front"]').last()).toBeInViewport({ ratio: 0.95 });
  for (const theme of ["glass", "mouve", "brutalism"]) {
    const backgrounds = new Set<string>();
    for (const mode of ["light", "dark"]) {
      await page.evaluate(
        ({ theme, mode }) => {
          const root = document.documentElement;
          root.dataset.theme = theme + "-" + mode;
          root.classList.toggle("light", mode === "light");
          root.classList.toggle("dark", mode === "dark");
        },
        { theme, mode }
      );
      const cards = list.locator('[data-slot="card"]');
      await expect(cards).toHaveCount(10);
      const fits = await cards.evaluateAll((nodes) =>
        nodes.every(
          (node) => node.scrollHeight <= node.clientHeight && node.scrollWidth <= node.clientWidth
        )
      );
      expect(fits).toBe(true);
      backgrounds.add(
        await cards.first().evaluate((node) => getComputedStyle(node).backgroundColor)
      );
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true
      );
    }
    expect(backgrounds.size).toBe(2);
  }
});

test("the music pass shares audio, artwork and seek position with the player", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const streams: string[] = [];
  await page.route("https://api.audius.co/v1/tracks/*/stream", (route) => {
    streams.push(route.request().url());
    return serveAudio(route);
  });
  const list = await openBadges(page);
  const music = list.getByRole("listitem").first();
  await music.getByRole("button", { name: "翻到背面 · Music" }).click();
  expect(streams).toEqual([]);
  await music.getByRole("option", { name: /播放 Ghosties/ }).click();
  const audio = page.locator('[data-slot="audio-player-audio"]');
  const mini = page.getByRole("dialog", { name: "音乐播放器" });
  await expect(mini.getByText("Ghosties")).toBeVisible();
  await expect(audio).toHaveCount(1);
  await expect
    .poll(() => audio.evaluate((el: HTMLAudioElement) => el.currentTime))
    .toBeGreaterThan(0);
  expect(streams[0]).toContain("/Q4gmzwv/stream");
  await mini.getByRole("button", { name: "暂停" }).click();
  await page.keyboard.press("Escape");
  await music.getByRole("button", { name: "翻回正面 · Music" }).click();
  await expect(music.locator('[data-face="front"]')).toContainText("Ghosties");
  await expect(music.locator('[data-face="front"] img[src$="blue.webp"]')).toBeVisible();
  await music.getByRole("slider").press("ArrowRight");
  await expect
    .poll(() => audio.evaluate((el: HTMLAudioElement) => el.currentTime))
    .toBeGreaterThanOrEqual(5);
  await music.getByRole("button", { name: "翻到背面 · Music" }).click();
  await music.getByRole("button", { name: "打开播放器" }).click();
  await expect(mini.getByText("Ghosties")).toBeVisible();
  await expect(audio).toHaveJSProperty("paused", true);
});

test.describe("music on touch screens", () => {
  test.use({
    viewport: { width: 320, height: 760 },
    hasTouch: true,
    contextOptions: { reducedMotion: "reduce" },
  });
  test("opening the player keeps an unrelated queue until a song is selected", async ({ page }) => {
    await page.route("https://api.audius.co/v1/tracks/trending**", (route) =>
      route.fulfill({
        json: {
          data: [
            {
              id: "other",
              title: "Existing song",
              user: { name: "Artist" },
              duration: 16,
              is_streamable: true,
              is_stream_gated: false,
            },
          ],
        },
      })
    );
    await page.route("https://api.audius.co/v1/tracks/*/stream", serveAudio);
    const list = await openBadges(page);
    const mini = page.getByRole("dialog", { name: "音乐播放器" });
    await page.keyboard.press("Control+Alt+m");
    await expect(mini.getByText("Existing song")).toBeVisible();
    await page.keyboard.press("Escape");
    const music = list.getByRole("listitem").first();
    await music.getByRole("button", { name: "翻到背面 · Music" }).tap();
    await music.getByRole("button", { name: "打开播放器" }).tap();
    await expect(mini.getByText("Existing song")).toBeVisible();
    await page.keyboard.press("Escape");
    await music.getByRole("option", { name: /播放 With You/ }).tap();
    await expect(mini.getByText("With You")).toBeVisible();
    await expect(music.getByRole("option", { name: /暂停 With You/ })).toBeVisible();
  });
});
