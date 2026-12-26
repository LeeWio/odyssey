import { expect, test, type Page } from "@playwright/test";
import { wav } from "./fixtures/audio";
import { catalog } from "./fixtures/music";
import { mobileArticle } from "./fixtures/articles";

const origin = "/test/rich-text?modal=1&postId=new";
const draftPath = "/api/v1/admin/posts/editor-drafts/new";
const marker = "This draft belongs to my article.";

test.use({ locale: "en-US", actionTimeout: 10_000 });

async function openEditor(page: Page) {
  await page.getByRole("button", { name: "Open editor", exact: true }).press("Enter");
  const modal = page.getByRole("dialog", { name: "Create article", exact: true });
  const document = modal.locator('.tiptap[contenteditable="true"]');
  await expect(document).toBeVisible();
  return { modal, document };
}

test("keeps one private draft across reload, retries a failed save, and discards it", async ({
  page,
}) => {
  let snapshot: Record<string, unknown> | null = null;
  let writes = 0;
  let failNextWrite = true;
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    localStorage.setItem(
      "odyssey_auth",
      JSON.stringify({
        accessToken: "editor-fixture",
        username: "writer",
        roles: ["ROLE_ADMIN"],
        permissions: [],
        isAuthenticated: true,
      })
    );
  });
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const { pathname, searchParams } = new URL(request.url());
    const fulfill = (data: unknown) => route.fulfill({ json: { code: 200, message: "OK", data } });
    if (pathname === "/api/v1/user/me") return fulfill({ id: 1, username: "writer" });
    if (pathname !== draftPath) return route.fallback();
    if (request.method() === "GET") return fulfill(snapshot);
    if (request.method() === "DELETE") {
      expect(searchParams.get("revision")).toBe(snapshot?.revision);
      snapshot = null;
      return fulfill(null);
    }
    expect(request.method()).toBe("PUT");
    if (failNextWrite) {
      failNextWrite = false;
      return route.abort("internetdisconnected");
    }
    const { revision, ...fields } = request.postDataJSON();
    expect(revision).toBe(snapshot?.revision ?? null);
    snapshot = { ...fields, revision: `revision-${++writes}`, savedAt: "2026-11-19T11:00:00Z" };
    return fulfill(snapshot);
  });

  await page.goto(origin);
  const { modal, document } = await openEditor(page);
  await document.fill(marker);
  await expect(
    modal.getByRole("status").filter({ hasText: "Draft could not be saved" })
  ).toBeVisible();
  await expect(document).toContainText(marker);
  await modal.getByRole("button", { name: "Retry", exact: true }).press("Enter");
  await expect(modal.getByRole("status").filter({ hasText: /^Draft saved$/ })).toBeVisible();

  const title = modal.getByRole("textbox", { name: /^Title/ });
  await expect(title).toHaveCount(0);
  await modal.getByRole("button", { name: "Open settings" }).click();
  await title.fill("A private draft title");
  await modal.getByRole("button", { name: "Close editor" }).press("Enter");
  await expect(modal).toBeHidden();
  expect(snapshot).toMatchObject({ postData: { title: "A private draft title" } });
  const browserDraft = await page.evaluate(() =>
    localStorage.getItem("odyssey_rich_text_draft:new")
  );
  expect(browserDraft).toBeNull();

  await page.reload();
  const reopened = await openEditor(page);
  await expect(reopened.document).toContainText(marker);
  await reopened.modal.getByRole("button", { name: "Open settings" }).click();
  await expect(reopened.modal.getByRole("textbox", { name: /^Title/ })).toHaveValue(
    "A private draft title"
  );
  await reopened.modal.getByRole("button", { name: "Discard draft", exact: true }).press("Enter");
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Discard draft", exact: true })
    .press("Enter");
  await expect(modal).toBeHidden();
  expect(snapshot).toBeNull();
  await expect((await openEditor(page)).document).not.toContainText(marker);
});

test("preserves local edits and resolves a reviewed server revision conflict", async ({ page }) => {
  const first = "Initial server draft";
  const concurrent = "Server revision from another tab";
  const doc = (text: string) => ({
    type: "doc",
    content: [{ type: "paragraph", content: [{ type: "text", text }] }],
  });
  const translations = {
    en: { title: "Old translated title", content: JSON.stringify(doc("Old translated body")) },
  };
  let snapshot = {
    content: doc(first),
    postData: {
      title: "Article",
      content: JSON.stringify(doc(first)),
      translations,
    },
    revision: "revision-first",
    savedAt: "2026-11-19T11:00:00Z",
  };
  const revisions: string[] = [];
  let published: Record<string, unknown> | null = null;
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    localStorage.setItem(
      "odyssey_auth",
      JSON.stringify({
        accessToken: "editor-fixture",
        username: "writer",
        roles: ["ROLE_ADMIN"],
        permissions: [],
        isAuthenticated: true,
      })
    );
  });
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const { pathname } = new URL(request.url());
    const fulfill = (data: unknown) => route.fulfill({ json: { code: 200, message: "OK", data } });
    if (pathname === "/api/v1/user/me") return fulfill({ id: 1, username: "writer" });
    if (pathname === "/api/v1/admin/posts" && request.method() === "POST") {
      const body = request.postDataJSON();
      published = body;
      return fulfill({ ...mobileArticle, ...body });
    }
    if (pathname !== draftPath) return route.fallback();
    if (request.method() === "GET") return fulfill(snapshot);
    const { revision, ...fields } = request.postDataJSON();
    revisions.push(revision);
    if (revision !== snapshot.revision) {
      return route.fulfill({
        status: 409,
        json: { code: 409, message: "Editor draft changed", data: null },
      });
    }
    snapshot = { ...snapshot, ...fields, revision: "revision-final" };
    return fulfill(snapshot);
  });

  await page.goto(origin);
  const { modal, document } = await openEditor(page);
  await expect(document).toContainText(first);
  snapshot = {
    ...snapshot,
    content: doc(concurrent),
    postData: { ...snapshot.postData, content: JSON.stringify(doc(concurrent)) },
    revision: "revision-other-tab",
  };
  await document.fill(marker);
  await expect(modal.getByText("The server draft changed while you were editing.")).toBeVisible();
  await expect(document).toContainText(marker);
  await modal.getByRole("button", { name: "Review server draft" }).click();
  const review = page.getByRole("dialog", { name: "Review server draft" });
  await expect(review.getByRole("textbox")).toHaveValue(new RegExp(concurrent));
  await expect(review.locator("ins").first()).toBeVisible();
  await expect(review.locator("del").first()).toBeVisible();
  await review.getByRole("button", { name: "Save my draft" }).click();
  await expect(review).toBeHidden();
  await expect(modal.getByText("Draft saved", { exact: true })).toBeVisible();
  expect(revisions).toEqual(["revision-first", "revision-other-tab"]);
  expect(snapshot.content).toMatchObject(doc(marker));
  expect(snapshot.postData.translations).toEqual(translations);

  await modal.getByRole("button", { name: "Open settings" }).press("Enter");
  await expect(modal.getByRole("tablist", { name: "Content language" })).toHaveCount(0);
  await expect(modal.getByRole("textbox", { name: /^Title/ })).toHaveValue("Article");
  await modal.getByRole("button", { name: "Back to editor" }).press("Enter");
  await expect(document).toContainText(marker);

  await page.reload();
  const reopened = await openEditor(page);
  await expect(reopened.document).toContainText(marker);
  const originalBody = "这篇文章用中文发布。";
  await reopened.document.fill(originalBody);
  await reopened.modal.getByRole("button", { name: "Open settings" }).press("Enter");
  await reopened.modal.getByRole("textbox", { name: /^Title/ }).fill("");
  await reopened.modal.getByRole("button", { name: "Publish", exact: true }).press("Enter");
  const title = reopened.modal.getByRole("textbox", { name: /^Title/ });
  await expect(title).toBeFocused();
  await expect(title).toHaveAttribute("aria-invalid", "true");
  await title.fill("发布原文");
  await expect(title).not.toHaveAttribute("aria-invalid", "true");
  await reopened.modal.getByRole("textbox", { name: "Summary", exact: true }).fill("文章摘要");
  await reopened.modal.getByRole("button", { name: "Publish", exact: true }).press("Enter");
  const slug = reopened.modal.getByRole("textbox", { name: /^Slug/ });
  await expect(slug).toBeFocused();
  await expect(slug).toHaveAttribute("aria-invalid", "true");
  await expect(reopened.modal.getByText("Enter a slug before saving.")).toBeVisible();
  await slug.fill("original-article");
  await expect(slug).not.toHaveAttribute("aria-invalid", "true");
  await reopened.modal.getByRole("button", { name: "Publish", exact: true }).press("Enter");
  await expect(reopened.modal).toBeHidden();
  expect(published).toMatchObject({
    title: "发布原文",
    summary: "文章摘要",
    slug: "original-article",
    status: "PUBLISHED",
    content: expect.stringContaining(originalBody),
  });
  expect(published).not.toHaveProperty("translations");
});

test("locates publication issues in a restored mobile draft and loads organization on demand", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const content = {
    type: "doc",
    content: [
      { type: "image", attrs: { src: "/favicon.ico", alt: "Site icon" } },
      { type: "youtube", attrs: { src: "invalid-video" } },
      { type: "image", attrs: { src: "/favicon.ico", alt: "" } },
      { type: "audio", attrs: { src: "" } },
      { type: "paragraph" },
    ],
  };
  const organizationRequests: string[] = [];
  await page.route("**/api/v1/admin/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === draftPath) {
      const snapshot = {
        content,
        postData: { title: "Media notes", slug: "media-notes", content: JSON.stringify(content) },
        revision: "media-draft",
        savedAt: "2026-11-19T11:00:00Z",
      };
      return route.fulfill({ json: { code: 200, message: "OK", data: snapshot } });
    }
    if (/\/(categories|columns|tags)$/.test(path)) {
      organizationRequests.push(path.split("/").at(-1)!);
      return route.fulfill({ json: { code: 200, message: "OK", data: [] } });
    }
    return route.fallback();
  });
  await page.goto(origin);
  const { modal, document } = await openEditor(page);
  const settings = modal.getByRole("button", { name: "Open settings" });
  await settings.click();
  await expect(modal.getByText(/missing source before saving/)).toBeVisible();
  expect(organizationRequests).toEqual([]);
  await modal.getByRole("button", { name: "Categories, columns and tags" }).click();
  await expect
    .poll(() => [...organizationRequests].sort())
    .toEqual(["categories", "columns", "tags"]);
  await expect(modal.getByRole("switch", { name: "Featured article" })).toBeVisible();
  const saveDraft = modal.getByRole("button", { name: "Save Draft" });
  const publish = modal.getByRole("button", { name: "Publish", exact: true });
  const locate = modal.getByRole("button", { name: "Go to media" });
  await expect(saveDraft).toBeDisabled();
  await expect(publish).toBeDisabled();
  await locate.click();
  await expect(document).toBeFocused();
  await page.keyboard.press("Backspace");
  await settings.click();
  await expect(modal.getByText(/invalid YouTube link before publishing/)).toBeVisible();
  await expect(saveDraft).toBeEnabled();
  await expect(publish).toBeDisabled();
  await page.route("https://www.youtube-nocookie.com/**", (route) =>
    route.fulfill({ contentType: "text/html", body: "<p>Test player</p>" })
  );
  await locate.click();
  await expect(document).toBeFocused();
  const videoMenu = page.getByRole("toolbar", { name: "Edit video" });
  const videoUrl = videoMenu.getByRole("textbox", { name: /YouTube URL/ });
  await expect(videoUrl).toHaveValue("invalid-video");
  await videoUrl.fill("https://www.youtube.com/feed/trending");
  await expect(videoMenu.getByText("Enter a YouTube video or playlist link.")).toBeVisible();
  await expect(videoMenu.getByRole("button", { name: "Apply link" })).toBeDisabled();
  await videoUrl.press("Escape");
  await expect(document).toBeFocused();
  await expect(videoUrl).toHaveValue("invalid-video");
  const correctedUrl = "https://www.youtube.com/watch?v=jNQXAC9IVRw";
  await videoUrl.fill(correctedUrl);
  await videoUrl.press("Enter");
  const player = document.locator("[data-youtube-video] iframe");
  await expect(player).toHaveAttribute("src", /youtube-nocookie.com\/embed\/jNQXAC9IVRw/);
  await expect(document).toBeFocused();
  await page.keyboard.press("ControlOrMeta+z");
  await expect(player).not.toHaveAttribute("src", /jNQXAC9IVRw/);
  await page.keyboard.press("ControlOrMeta+Shift+z");
  await expect(player).toHaveAttribute("src", /jNQXAC9IVRw/);
  await settings.click();
  await expect(modal.getByText(/image description before publishing/)).toBeVisible();
  await locate.click();
  await page.getByRole("button", { name: "Edit image description" }).click();
  const description = page.getByRole("textbox", { name: /Alternative text/ });
  await description.fill("Mountain trail");
  await description.press("Escape");
  await expect(document.locator("img[alt='Site icon']")).toHaveCount(1);
  await expect(document.locator("img[alt='Mountain trail']")).toHaveCount(1);
  await settings.click();
  await expect(publish).toBeEnabled();
  await expect(locate).toHaveCount(0);
});

test("keeps title edits during music upload and saves the selected order to the draft", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() =>
    localStorage.setItem(
      "odyssey_auth",
      JSON.stringify({
        accessToken: "editor-fixture",
        username: "writer",
        roles: ["ROLE_ADMIN"],
        permissions: [],
        isAuthenticated: true,
      })
    )
  );
  const [first, second] = catalog.data;
  const entry = { track: first, fileName: "first.wav" };
  let snapshot: Record<string, unknown> | null = null;
  let writes = 0;
  const pending = Promise.withResolvers<void>();
  await page.route("**/api/v1/**", async (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    const respond = (data: unknown) => route.fulfill({ json: { code: 200, message: "OK", data } });
    if (path === "/api/v1/user/me") return respond({ id: 1, username: "writer" });
    if (path === draftPath) {
      if (req.method() === "PUT")
        snapshot = {
          ...req.postDataJSON(),
          revision: "draft-" + ++writes,
          savedAt: "2026-11-19T11:00:00Z",
        };
      return respond(snapshot);
    }
    if (path === "/api/v1/admin/files/upload") {
      await pending.promise;
      return respond({
        id: 1,
        fileName: "first.wav",
        originalName: "First.wav",
        fileUrl: first.src,
        fileSize: wav.length,
        fileType: "audio/wav",
        thumbnailUrl: null,
        width: null,
        height: null,
        createdAt: "2026-11-19T11:00:00Z",
      });
    }
    if (path === "/api/v1/admin/music/1") {
      expect(req.postDataJSON().title).toBe("First");
      return respond(entry);
    }
    if (path === "/api/v1/admin/music")
      return respond({
        list: [entry, { track: second, fileName: "second.wav" }],
        total: 2,
        page: 0,
        size: 12,
        totalPages: 1,
      });
    return route.fallback();
  });
  await page.goto(origin);
  const { modal, document } = await openEditor(page);
  await document.fill(marker);
  await modal.getByRole("button", { name: "Open settings" }).click();
  const button = (name: string) => modal.getByRole("button", { name, exact: true });
  await modal
    .locator('input[multiple][accept*="audio/mpeg"]')
    .setInputFiles({ name: "First.wav", mimeType: "audio/wav", buffer: wav });
  try {
    await expect(button("Publish")).toBeDisabled();
    await expect(button("Close editor")).toBeDisabled();
    await modal.getByRole("textbox", { name: /^Title/ }).fill("Still editing");
  } finally {
    pending.resolve();
  }
  await expect(button("Remove Quiet Bloom")).toBeVisible();
  await button("Choose from library").click();
  await button("Add Second track").click();
  await button("Move up Second track").click();
  await button("Close editor").click();
  await expect(modal).toBeHidden();
  expect(snapshot).toMatchObject({
    postData: { title: "Still editing", music: { autoplay: true, tracks: [second, first] } },
  });
});
