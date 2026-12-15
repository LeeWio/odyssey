import { expect, test } from "@playwright/test";
import { serveAudio, wav } from "./fixtures/audio";

const editor = '.ProseMirror[contenteditable="true"]';

test("plays, seeks with the keyboard and pauses another article audio", async ({ page }) => {
  let requests = 0;
  await page.route("**/audio-e2e/*.wav", (route) => {
    requests++;
    return serveAudio(route);
  });
  await page.goto("/single/audio-player", { waitUntil: "domcontentloaded" });
  const first = page.getByRole("group", { name: "Field recording", exact: true });
  const second = page.getByRole("group", { name: "Voice memo", exact: true });
  await expect(first.getByRole("button", { name: "Play", exact: true })).toBeVisible();
  await expect(second.getByRole("slider")).toBeDisabled();
  await expect(page.locator("[data-article-body] audio")).toHaveCount(2);
  expect(requests).toBe(0);
  await first.getByRole("button", { name: "Play", exact: true }).click();
  await expect(first.getByRole("button", { name: "Pause", exact: true })).toBeVisible();
  await first.getByRole("slider").press("ArrowRight");
  await expect
    .poll(() => first.locator("audio").evaluate((audio) => (audio as HTMLAudioElement).currentTime))
    .toBeGreaterThan(4);
  await first.getByRole("button", { name: "Playback speed 1×" }).click();
  await expect(first.getByRole("button", { name: "Playback speed 1.25×" })).toBeVisible();
  await first.getByRole("button", { name: "Mute", exact: true }).click();
  await expect(first.getByRole("button", { name: "Unmute", exact: true })).toBeVisible();
  await second.getByRole("button", { name: "Play", exact: true }).click();
  await expect(second.getByRole("button", { name: "Pause", exact: true })).toBeVisible();
  await expect(first.getByRole("button", { name: "Play", exact: true })).toBeVisible();
  await expect(second.getByRole("slider")).toBeEnabled();
});

test("keeps a native audio control available without JavaScript", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    await page.goto("/single/audio-player");
    const audio = page.locator("figure[data-article-audio] audio").first();
    await expect(audio).toBeVisible();
    await expect(audio).toHaveAttribute("controls", "");
    await expect(audio).toHaveAttribute("preload", "none");
    await expect(audio).toHaveAccessibleName("Field recording");
  } finally {
    await context.close();
  }
});

test("offers retry after an audio error and fits a narrow dark article", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  let fail = true;
  await page.route("**/audio-e2e/field.wav", (route) =>
    fail ? route.fulfill({ status: 404, body: "" }) : serveAudio(route)
  );
  await page.goto("/single/audio-player");
  const player = page.getByRole("group", { name: "Field recording", exact: true });
  await player.getByRole("button", { name: "Play", exact: true }).click();
  await expect(player.getByRole("alert")).toContainText("Audio unavailable");
  await expect(player.getByRole("link", { name: "Download audio" })).toBeVisible();
  fail = false;
  await player.getByRole("button", { name: "Retry playback", exact: true }).click();
  await expect(player.getByRole("button", { name: "Pause", exact: true })).toBeVisible();
  const overflow = await player.evaluate((node) => node.scrollWidth - node.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});

test("inserts an audio upload from the slash menu", async ({ page }) => {
  await page.goto("/test/rich-text?preview=audio");
  const document = page.locator(editor);
  await document.locator("p").last().click();
  await page.keyboard.type("/audio");
  await expect(page.getByRole("listbox", { name: "Insert block" })).toBeVisible();
  await expect(page.getByRole("option", { name: /Audio/ })).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(document.getByText("Add an audio file", { exact: true })).toBeVisible();
  await expect(document.getByRole("button", { name: "Select file", exact: true })).toBeVisible();
});

test("edits the title, recovers from a failed replacement and persists measured metadata", async ({
  page,
}) => {
  await page.route("**/audio-e2e/*.wav", serveAudio);
  let failUpload = true;
  await page.route("**/api/v1/admin/files/upload", (route) => {
    if (failUpload) return route.fulfill({ status: 500, json: { message: "Upload failed" } });
    return route.fulfill({
      json: {
        code: 200,
        message: "OK",
        data: {
          fileName: "replacement.wav",
          originalName: "replacement.wav",
          fileUrl: "/audio-e2e/replacement.wav",
          thumbnailUrl: null,
          width: null,
          height: null,
          fileSize: wav.length,
          fileType: "audio/wav",
          createdAt: "2026-12-01T12:00:00Z",
        },
      },
    });
  });
  await page.goto("/test/rich-text?preview=audio");
  await expect(page.getByTestId("draft-status")).toHaveText("Editor ready");
  const document = page.locator(editor);
  await document.getByText("Field recording", { exact: true }).click();
  await page.getByRole("button", { name: "Edit audio title" }).click();
  await page.getByRole("textbox", { name: "Title", exact: true }).fill("Evening field notes");
  await page.getByRole("button", { name: "Apply", exact: true }).click();
  const renamed = document.getByRole("group", { name: "Evening field notes", exact: true });
  await expect(renamed).toBeVisible();
  await renamed.getByText("Evening field notes", { exact: true }).click();
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Replace audio", exact: true }).click();
  await (await chooser).setFiles({ name: "replacement.wav", mimeType: "audio/wav", buffer: wav });
  const retry = document.getByRole("button", { name: "Retry uploading replacement.wav" });
  await expect(retry).toBeVisible();
  await expect(renamed.locator("audio")).toHaveAttribute("src", "/audio-e2e/field.wav");
  failUpload = false;
  await retry.click();
  await expect(renamed.locator("audio")).toHaveAttribute("src", "/audio-e2e/replacement.wav");
  await expect(
    document.getByRole("group", { name: "Voice memo" }).locator("audio")
  ).toHaveAttribute("src", "/audio-e2e/voice.wav");
  await page.getByRole("button", { name: "Undo action", exact: true }).click();
  await expect(renamed.locator("audio")).toHaveAttribute("src", "/audio-e2e/field.wav");
  await expect(document.locator("[data-replace-media]")).toHaveCount(2);
  await page.getByRole("button", { name: "Redo action", exact: true }).click();
  await expect(renamed.locator("audio")).toHaveAttribute("src", "/audio-e2e/replacement.wav");

  await page.getByTestId("save-draft").click();
  await expect(page.getByTestId("draft-status")).toHaveText("Draft saved");
  await page.reload();
  await expect(renamed.locator("audio")).toHaveAttribute("src", "/audio-e2e/replacement.wav");
  await expect(renamed.getByRole("slider")).toBeEnabled();
  await expect(renamed.locator("[data-slot=waveform-bar]").first()).toHaveAttribute(
    "style",
    /--_level:/
  );
});
