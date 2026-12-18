import { expect, test, type Page } from "@playwright/test";

import { catalog } from "./fixtures/music";
import { wav } from "./fixtures/audio";

const filesPath = "/api/v1/admin/files";

const asset = (id: number, originalName: string) => ({
  id,
  originalName,
  fileName: `stored-${id}.pdf`,
  fileUrl: `https://assets.example.test/stored-${id}.pdf`,
  thumbnailUrl: null,
  width: null,
  height: null,
  fileSize: 2048,
  fileType: "application/pdf",
  createdAt: "2026-11-19T04:00:00",
});

async function openAssets(page: Page) {
  await page.getByRole("button", { name: "Open account menu", exact: true }).click();
  await page.getByRole("menuitem", { name: "Dashboard", exact: true }).press("Enter");
  const dashboard = page.getByRole("dialog", { name: "Dashboard Overlay" });
  await dashboard.getByRole("row", { name: "Materials", exact: true }).press("Enter");
  return page.getByRole("region", { name: "Asset files" });
}

async function prepare(page: Page) {
  const state = {
    assets: Array.from({ length: 20 }, (_, index) =>
      asset(21 - index, `Asset ${21 - index}.pdf`)
    ).concat(asset(1, "Original chart.pdf")),
    deletedName: "",
    removals: 0,
    uploads: 0,
    failSearch: true,
  };

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    localStorage.setItem(
      "odyssey_auth",
      JSON.stringify({
        accessToken: "admin-test-token",
        username: "owner",
        roles: ["ROLE_ADMIN"],
        permissions: [],
        isAuthenticated: true,
      })
    );
  });

  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const { pathname } = url;
    const fulfill = (data: unknown) => route.fulfill({ json: { code: 200, message: "OK", data } });
    if (pathname === filesPath) {
      expect(url.searchParams.getAll("sort")).toEqual(["createdAt,desc", "id,desc"]);
      const keyword = url.searchParams.get("keyword")?.toLowerCase() ?? "";
      if (keyword && state.failSearch) {
        state.failSearch = false;
        return route.fulfill({ status: 500, json: { code: 500, message: "Try again" } });
      }
      const matches = state.assets.filter((file) =>
        file.originalName.toLowerCase().includes(keyword)
      );
      const index = Number(url.searchParams.get("page"));
      const size = Number(url.searchParams.get("size"));
      return fulfill({
        list: matches.slice(index * size, (index + 1) * size),
        total: matches.length,
        page: index + 1,
        size,
        totalPages: Math.ceil(matches.length / size),
      });
    }
    if (pathname === `${filesPath}/upload` && request.method() === "POST") {
      state.uploads += 1;
      if (state.uploads === 1) {
        return route.fulfill({ status: 500, json: { code: 500, message: "Upload failed" } });
      }
      const uploaded = asset(22, "Uploaded report.pdf");
      state.assets.unshift(uploaded);
      return fulfill(uploaded);
    }
    if (pathname.startsWith(`${filesPath}/`) && request.method() === "DELETE") {
      state.deletedName = decodeURIComponent(pathname.slice(filesPath.length + 1));
      state.removals += 1;
      if (state.removals > 1) {
        state.assets = state.assets.filter((file) => file.fileName !== state.deletedName);
      }
      return fulfill(null);
    }
    if (pathname.startsWith(`${filesPath}/`) && pathname.endsWith("/usage")) {
      return fulfill({ total: 0, locations: [] });
    }
    if (pathname === `${filesPath}/inventory`) {
      return fulfill({ providerType: "local", assetCount: state.assets.length });
    }
    if (pathname === `${filesPath}/integrity`) return fulfill({ checkedAssetCount: 0 });
    if (pathname === "/api/v1/user/me") return fulfill({ id: 1, username: "owner" });
    if (pathname.endsWith("/unread/count")) return fulfill(0);
    return route.fallback();
  });

  await page.goto("/");
  return state;
}

test.use({ locale: "en-US", actionTimeout: 10_000 });

test("browses existing assets, recovers a failed search and removes the last asset on a page", async ({
  page,
}) => {
  const state = await prepare(page);
  const files = await openAssets(page);
  await expect(files.getByText("Asset 21.pdf", { exact: true })).toBeVisible();
  await files.getByRole("button", { name: "Next" }).click();
  await expect(files.getByText("Original chart.pdf", { exact: true })).toBeVisible();
  await expect(files.getByText("Asset 21.pdf", { exact: true })).toHaveCount(0);

  await files.getByRole("textbox", { name: "Filename" }).fill(" chart ");
  await files.getByRole("button", { name: "Search", exact: true }).click();
  await expect(files.getByText("Couldn’t load asset files.")).toBeVisible();
  await files.getByRole("button", { name: "Retry list" }).click();
  await expect(files.getByText("Original chart.pdf", { exact: true })).toBeVisible();
  await expect(files.getByRole("navigation", { name: "Asset pages" })).toHaveCount(0);

  await files.getByRole("button", { name: "Clear", exact: true }).click();
  await files.getByRole("button", { name: "Next" }).click();
  await files.getByRole("button", { name: "Delete Original chart.pdf" }).click();
  const confirmation = page.getByRole("alertdialog", { name: "Delete asset?" });
  await expect(confirmation).toBeVisible();
  await confirmation.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(confirmation).toHaveCount(0);
  expect(state.deletedName).toBe("stored-1.pdf");
  await expect(files.getByText("Original chart.pdf", { exact: true })).toBeVisible();
  await files.getByRole("button", { name: "Delete Original chart.pdf" }).click();
  await confirmation.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(confirmation).toHaveCount(0);
  expect(state.removals).toBe(2);
  await expect(files.getByText("Asset 21.pdf", { exact: true })).toBeVisible();
  await expect(files.getByRole("navigation", { name: "Asset pages" })).toHaveCount(0);
});

test("retries the same file and refreshes the server-backed list", async ({ page }) => {
  const state = await prepare(page);
  const files = await openAssets(page);
  await expect(files.getByText("Asset 21.pdf", { exact: true })).toBeVisible();
  await page
    .getByRole("dialog", { name: "Dashboard Overlay" })
    .locator('input[type=file][accept*="application/pdf"]')
    .setInputFiles({
      name: "Uploaded report.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.4"),
    });
  await expect(page.getByText("Upload failed", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Retry upload", exact: true }).click();
  await expect(files.getByText("Uploaded report.pdf", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("dialog", { name: "Dashboard Overlay" }).getByText("22", { exact: true })
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Retry upload", exact: true })).toHaveCount(0);
  expect(state.uploads).toBe(2);

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(files.getByRole("button", { name: "Preview Uploaded report.pdf" })).toBeVisible();
  expect(await files.evaluate((section) => section.scrollWidth)).toBeLessThanOrEqual(
    await files.evaluate((section) => section.clientWidth)
  );
});

test("keeps deletion disabled when the usage check fails or finds a reference", async ({
  page,
}) => {
  const state = await prepare(page);
  let attempts = 0;
  await page.route("**/api/v1/admin/files/stored-21.pdf/usage", async (route) => {
    attempts += 1;
    if (attempts === 1) {
      return route.fulfill({ status: 503, json: { code: 503, message: "Unavailable" } });
    }
    return route.fulfill({
      json: {
        code: 200,
        message: "OK",
        data: {
          total: 3,
          locations: [
            { kind: "SERIES_COVER", id: 17, label: "A draft column" },
            { kind: "FRIEND_LINK_AVATAR", id: 18, label: "A site" },
            { kind: "ARTICLE_REVISION", id: 19, label: "Saved title · v3" },
          ],
        },
      },
    });
  });
  const files = await openAssets(page);
  await files.getByRole("button", { name: "Delete Asset 21.pdf", exact: true }).click();
  const dialog = page.getByRole("alertdialog", { name: "Delete asset?" });
  const remove = dialog.getByRole("button", { name: "Delete", exact: true });
  await expect(dialog.getByText("Couldn’t check usage.", { exact: false })).toBeVisible();
  await expect(remove).toBeDisabled();
  await dialog.getByRole("button", { name: "Retry usage check" }).click();
  await expect(dialog.getByText("Column cover · A draft column", { exact: true })).toBeVisible();
  await expect(dialog.getByText("Friend link avatar · A site", { exact: true })).toBeVisible();
  await expect(
    dialog.getByText("Article revision · Saved title · v3", { exact: true })
  ).toBeVisible();
  await expect(remove).toBeDisabled();
  expect(state.removals).toBe(0);
});

test("music uploads recover from rate limits and only selected tracks become featured", async ({
  page,
}) => {
  await prepare(page);
  const [song, other] = catalog.data;
  let uploads = 0;
  let featured: number[] = [];
  await page.route("**/api/v1/admin/files/upload", (route) => {
    uploads++;
    if (uploads === 1)
      return route.fulfill({ status: 429, json: { code: 429, message: "Rate limited" } });
    return route.fulfill({
      json: {
        code: 200,
        message: "OK",
        data: {
          ...asset(1, "first.wav"),
          fileType: "audio/wav",
          fileName: "first.wav",
          fileUrl: song.src,
        },
      },
    });
  });
  const entry = { track: song, fileName: "first.wav" };
  await page.route("**/api/v1/admin/music**", (route) => {
    const path = new URL(route.request().url()).pathname;
    const respond = (data: unknown) => route.fulfill({ json: { code: 200, message: "OK", data } });
    if (path.endsWith("/home")) {
      featured = route.request().postDataJSON();
      return respond([song]);
    }
    if (path.endsWith("/1")) return respond(entry);
    const list = [{ track: other, fileName: "second.wav" }, ...(uploads > 1 ? [entry] : [])];
    return respond({ list, total: list.length, size: 12, page: 1, totalPages: 1 });
  });
  await page.route("**/api/v1/public/music/home", (r) =>
    r.fulfill({ json: { ...catalog, data: featured.length ? [song] : [] } })
  );
  await openAssets(page);
  const panel = page.getByRole("dialog", { name: "Dashboard Overlay" });
  const button = (name: string) => panel.getByRole("button", { name, exact: true });
  await panel
    .locator('input[accept*="audio/mpeg"]')
    .setInputFiles({ name: "first.wav", mimeType: "audio/wav", buffer: wav });
  await expect(panel.getByText(/Upload limit reached/)).toBeVisible();
  await button("Retry").click();
  await button("Add to homepage Quiet Bloom").click();
  expect(uploads).toBe(2);
  expect(featured).toEqual([]);
  await button("Save featured music").click();
  await expect.poll(() => featured).toEqual([1]);
  await expect(button("Save featured music")).toBeDisabled();
});

test("batch edits preserve lyrics, recommendations stay ordered and deletion skips used tracks", async ({
  page,
}) => {
  await prepare(page);
  const entries = catalog.data.map((track, index) => ({
    track: { ...track, album: "Original" },
    fileName: index ? "second.wav" : "first.wav",
    version: 4,
    lyrics: "Keep me",
  }));
  const edits: number[] = [];
  const deleted: string[] = [];
  let featured: number[] = [];
  await page.route("**/api/v1/public/music/home", (route) =>
    route.fulfill({ json: { ...catalog, data: [] } })
  );
  await page.route("**/api/v1/admin/music**", (route) => {
    const url = new URL(route.request().url());
    const respond = (data: unknown) => route.fulfill({ json: { code: 200, message: "OK", data } });
    if (url.pathname.endsWith("/home")) {
      featured = route.request().postDataJSON();
      for (const entry of entries) entry.version++;
      return respond([]);
    }
    if (route.request().method() === "PUT") {
      const id = Number(url.pathname.split("/").pop());
      const input = route.request().postDataJSON();
      expect(input).toMatchObject({ artist: "Batch artist", album: "Original", lyrics: "Keep me" });
      const entry = entries.find((x) => x.track.fileId === id)!;
      expect(url.searchParams.get("expectedVersion")).toBe(String(entry.version));
      edits.push(id);
      entry.track.artist = input.artist;
      entry.version++;
      return respond(entry);
    }
    return respond({ list: entries, total: entries.length, size: 12, page: 1, totalPages: 1 });
  });
  await page.route("**/api/v1/admin/files/*.wav/**", (route) => {
    const used = route.request().url().includes("first.wav");
    return route.fulfill({
      json: {
        code: 200,
        message: "OK",
        data: {
          total: used ? 1 : 0,
          locations: used ? [{ kind: "MUSIC_TRACK", id: 99, label: "A song" }] : [],
        },
      },
    });
  });
  await page.route("**/api/v1/admin/files/*.wav", (route) => {
    expect(route.request().method()).toBe("DELETE");
    deleted.push(route.request().url().split("/").pop()!);
    entries.splice(1, 1);
    return route.fulfill({ json: { code: 200, message: "OK", data: null } });
  });
  await openAssets(page);
  const panel = page.getByRole("dialog", { name: "Dashboard Overlay" });
  const button = (name: string) => panel.getByRole("button", { name, exact: true });
  await button("Select tracks").click();
  await button("Select page").click();
  await button("Edit details").click();
  await panel.getByRole("textbox", { name: "Artist", exact: true }).fill("Batch artist");
  await button("Save changes").click();
  await expect(button("Select tracks")).toBeVisible();
  expect(edits).toEqual([1, 2]);
  await button("Select tracks").click();
  for (const title of ["Second track", "Quiet Bloom"]) {
    const box = panel.getByRole("checkbox", { name: "Select " + title });
    await box.press("Space");
    await expect(box).toBeChecked();
  }
  await button("Add to homepage").click();
  await button("Save featured music").click();
  await expect.poll(() => featured).toEqual([2, 1]);
  await button("Edit Quiet Bloom").click();
  await button("Save changes").click();
  await expect.poll(() => edits).toEqual([1, 2, 1]);
  await button("Select tracks").click();
  await button("Select page").click();
  await button("Review and delete").click();
  const dialog = page.getByRole("alertdialog", { name: "Review and delete" });
  await expect(dialog.getByText(/1 reference/)).toBeVisible();
  expect(deleted).toEqual([]);
  await dialog.getByRole("button", { name: "Delete 1 unused" }).click();
  await expect(dialog).toBeHidden();
  expect(deleted).toEqual(["second.wav"]);
  await expect(panel.getByRole("checkbox", { name: "Select Quiet Bloom" })).toBeChecked();
});

test("cancelling an import stops the queue and retry resumes unfinished files", async ({
  page,
}) => {
  await prepare(page);
  let calls = 0;
  const hold = Promise.withResolvers<void>();
  await page.route("**/api/v1/admin/files/upload", async (route) => {
    const n = ++calls;
    if (n === 1) await hold.promise;
    await route.fulfill({
      json: { code: 200, message: "OK", data: { ...asset(n, "track.wav"), fileType: "audio/wav" } },
    });
  });
  await page.route("**/api/v1/admin/music**", (route) =>
    route.fulfill({
      json: {
        code: 200,
        message: "OK",
        data:
          route.request().method() === "PUT"
            ? { track: catalog.data[0], fileName: "song.wav" }
            : { list: [], total: 0, page: 1, size: 12, totalPages: 0 },
      },
    })
  );
  await page.route("**/api/v1/public/music/home", (r) =>
    r.fulfill({ json: { ...catalog, data: [] } })
  );
  await openAssets(page);
  const panel = page.getByRole("dialog", { name: "Dashboard Overlay" });
  await panel
    .locator('input[accept*="audio/mpeg"]')
    .setInputFiles(
      ["a.wav", "b.wav"].map((name) => ({ name, mimeType: "audio/wav", buffer: wav }))
    );
  await expect.poll(() => calls).toBe(1);
  await expect(panel.getByRole("progressbar", { name: /Uploading 1 of 2/ })).toBeVisible();
  await panel.getByRole("button", { name: "Cancel upload", exact: true }).click();
  await expect(panel.getByText(/b.wav · Upload audio/)).toBeVisible();
  hold.resolve();
  expect(calls).toBe(1);
  await panel.getByRole("button", { name: "Retry", exact: true }).click();
  await expect.poll(() => calls).toBe(3);
  await expect(panel.getByRole("button", { name: "Upload music", exact: true })).toBeEnabled();
});
function taggedMp3() {
  // ID3v2.3 front cover followed by four silent MPEG-1 Layer III frames.
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
    "base64"
  );
  const picture = Buffer.concat([Buffer.from("\0image/png\0\x03\0"), png]);
  const header = Buffer.alloc(20);
  header.write("ID3\x03");
  header[9] = picture.length + 10;
  header.write("APIC", 10);
  header.writeUInt32BE(picture.length, 14);
  const audio = Buffer.alloc(417);
  audio.writeUInt32BE(0xfffb9000);
  return Buffer.concat([header, picture, audio, audio, audio, audio]);
}

test("a rate limited cover can be retried without uploading the audio or saving tags twice", async ({
  page,
}) => {
  await prepare(page);
  const uploads: string[] = [];
  const saves: number[] = [];
  const entry = { track: catalog.data[0], fileName: "first.mp3" };
  await page.route("**/api/v1/public/music/home", (r) =>
    r.fulfill({ json: { ...catalog, data: [] } })
  );
  await page.route("**/api/v1/admin/files/upload", (route) => {
    const payload = route.request().postDataBuffer()!.toString("latin1");
    expect(payload).toContain('name="musicImport"');
    const cover = payload.includes('filename="cover.png"');
    uploads.push(cover ? "cover" : "audio");
    if (uploads.length === 2)
      return route.fulfill({ status: 429, json: { code: 429, message: "Rate limited" } });
    const assetData = cover
      ? { ...asset(2, "cover.png"), fileType: "image/png" }
      : { ...asset(1, "song.mp3"), fileType: "audio/mpeg" };
    return route.fulfill({ json: { code: 200, message: "OK", data: assetData } });
  });
  await page.route("**/api/v1/admin/music**", (route) => {
    const input = route.request().method() === "PUT" ? route.request().postDataJSON() : null;
    if (input) saves.push(input.coverId ?? 0);
    const data = input
      ? { ...entry, coverPending: input.coverPending }
      : { list: [entry], total: 1, page: 1, size: 12, totalPages: 1 };
    return route.fulfill({ json: { code: 200, message: "OK", data } });
  });
  await openAssets(page);
  const panel = page.getByRole("dialog", { name: "Dashboard Overlay" });
  await panel
    .locator('input[accept*="audio/mpeg"]')
    .setInputFiles({ name: "song.mp3", mimeType: "audio/mpeg", buffer: taggedMp3() });
  await expect(panel.getByText(/Track saved, cover pending/)).toBeVisible();
  expect(uploads).toEqual(["audio", "cover"]);
  await panel.getByRole("button", { name: "Retry", exact: true }).click();
  await expect.poll(() => saves).toEqual([0, 2]);
  await expect(panel.getByText(/Track saved, cover pending/)).toBeHidden();
  expect(uploads).toEqual(["audio", "cover", "cover"]);
});
