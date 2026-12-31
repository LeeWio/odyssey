import { expect, test } from "@playwright/test";
import { serveAudio } from "./fixtures/audio";
import { streamPath } from "./fixtures/music";

test.use({ locale: "en-US", viewport: { width: 390, height: 740 } });

test.beforeEach(async ({ page }) => {
  await page.route(streamPath, serveAudio);
  await page.goto("/single/article-music");
  await expect(page.getByRole("toolbar", { name: "Article controls" })).toBeVisible();
});

test("reading, comments and music keep one anchored surface and the draft", async ({ page }) => {
  const surface = page.locator("[data-reading-shell]");
  const initial = await surface.evaluateHandle((el) => el);
  const size = await surface.evaluate((el) => el.getBoundingClientRect().height);
  const frames = await surface.evaluateHandle((el) => {
    const samples: [number, number, number][] = [];
    const measure = () => {
      const rect = el.getBoundingClientRect();
      samples.push([rect.bottom, rect.left + rect.width / 2, rect.height]);
      requestAnimationFrame(measure);
    };
    measure();
    return samples;
  });
  const trigger = page.getByRole("button", { name: "Open comments" });
  await trigger.press("Enter");
  const comments = surface.getByRole("region", { name: "Article comments" });
  const close = comments.getByRole("button", { name: "Close comments" });
  const input = comments.locator("textarea");
  await input.fill("Still writing");
  await close.focus();
  await page.keyboard.press("Control+Alt+m");
  const player = surface.getByRole("dialog", { name: "Music player" });
  await player.getByRole("button", { name: /Expand player/ }).click();
  await player.getByRole("button", { name: "Play queue" }).click();
  await expect(player.getByRole("option", { name: /Quiet Bloom/ })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(player.getByRole("button", { name: "Play queue" })).toHaveAttribute(
    "aria-expanded",
    "false"
  );
  await page.keyboard.press("Escape");
  await expect(player.getByRole("button", { name: /Expand player/ })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(close).toBeFocused();
  await expect(input).toHaveValue("Still writing");
  await close.click();
  await expect(trigger).toBeFocused();
  await expect
    .poll(() => surface.evaluate((el) => el.getBoundingClientRect().height))
    .toBeCloseTo(size);
  expect(await surface.evaluate((el, original) => el === original, initial)).toBe(true);
  const samples = await frames.jsonValue();
  const [bottom, center] = samples[0]!;
  expect(samples.every(([y, x]) => Math.abs(y - bottom) < 1 && Math.abs(x - center) < 1)).toBe(
    true
  );
  expect(samples.some(([, , h]) => h > 100 && h < 300)).toBe(true);
});

test("article surface uses the theme's attached toolbar background", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 320, height: 664 });
  const shell = page.locator("[data-reading-shell]");
  await page.getByRole("button", { name: "Open comments" }).click();
  await expect(shell.getByRole("region", { name: "Article comments" })).toBeVisible();
  for (const variant of ["glass", "brutalism", "mouve"]) {
    for (const mode of ["light", "dark"]) {
      await page.evaluate(
        ({ variant, mode }) => {
          localStorage.setItem("odyssey_theme_variant", variant);
          window.dispatchEvent(new CustomEvent("odyssey-theme-change", { detail: { variant } }));
          window.dispatchEvent(
            new StorageEvent("storage", { key: "odyssey_theme_mode", newValue: mode })
          );
        },
        { variant, mode }
      );
      await expect(page.locator("html")).toHaveAttribute("data-theme", variant + "-" + mode);
      const styles = await shell.evaluate((el) => {
        const reference = document.createElement("div");
        reference.className = "toolbar toolbar--attached toolbar--horizontal action-bar__wrapper";
        reference.dataset.slot = "toolbar";
        el.parentElement!.append(reference);
        const appearance = (node: Element) => {
          const style = getComputedStyle(node);
          return [
            style.backgroundColor,
            style.backdropFilter,
            style.boxShadow,
            getComputedStyle(node, "::before").content,
          ];
        };
        const result = { actual: appearance(el), expected: appearance(reference) };
        reference.remove();
        return result;
      });
      expect(styles.actual).toEqual(styles.expected);
    }
  }
});

test("article surface reverses mid-expansion on Escape", async ({ page }) => {
  const shell = page.locator("[data-reading-shell]");
  const button = page.getByRole("button", { name: "Open comments" });
  const start = await shell.evaluate((el) => el.getBoundingClientRect().height);
  await button.press("Enter");
  const interrupted = await shell.evaluate(
    (el) =>
      new Promise<number>((resolve) => {
        const check = () => {
          const height = el.getBoundingClientRect().height;
          if (height < 90) {
            requestAnimationFrame(check);
            return;
          }
          window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", cancelable: true }));
          resolve(height);
        };
        check();
      })
  );
  expect(interrupted).toBeLessThan(456);
  await expect(button).toBeFocused();
  await expect
    .poll(() => shell.evaluate((el) => el.getBoundingClientRect().height))
    .toBeCloseTo(start);
  await button.press("Enter");
  await expect(shell.getByRole("button", { name: "Close comments" })).toBeFocused();
  await expect(shell.locator("textarea")).toBeInViewport();
});
