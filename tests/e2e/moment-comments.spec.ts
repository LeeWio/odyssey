import { expect, test, type Page } from "@playwright/test";

const momentUrl = "/moments/entry/809";
const roots = "/api/v1/public/comments/moment/809/roots";
const envelope = (data: unknown) => ({ code: 200, message: "OK", data });
const root = {
  id: 101,
  momentId: 809,
  username: "reader",
  content: "Original comment",
  replyCount: 3,
  createdAt: "2026-10-01T12:00:00Z",
};
const reply = { ...root, id: 104, parentId: 101, replyCount: 0, content: "Target reply" };
const pageResult = (list: unknown[]) => ({
  list,
  total: list.length,
  page: 1,
  size: 20,
  totalPages: list.length ? 1 : 0,
  nextCursor: null,
  hasMore: false,
});

async function mockRoots(page: Page, list: unknown[] = []) {
  await page.route(
    (url) => [roots, `${roots}/cursor`, `${roots}/hot`].includes(url.pathname),
    (route) => route.fulfill({ json: envelope(pageResult(list)) })
  );
}

async function mockAnchor(page: Page) {
  await page.route("**/api/v1/public/comments/104/context?**", (route) =>
    route.fulfill({
      json: envelope({
        rootCommentId: 101,
        rootComment: root,
        targetComment: reply,
        repliesWindow: pageResult(
          [102, 103].map((id) => ({ ...reply, id, content: `Earlier reply ${id}` }))
        ),
      }),
    })
  );
}

async function signIn(page: Page) {
  await page.addInitScript(() =>
    localStorage.setItem(
      "odyssey_auth",
      JSON.stringify({
        accessToken: "moment-comment-test",
        username: "reader",
        roles: ["ROLE_USER"],
        permissions: [],
        isAuthenticated: true,
      })
    )
  );
}

test.use({ locale: "en-US" });
test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
});

for (const width of [320, 390, 768, 1440]) {
  test(`lays out comments and the editor at ${width}px without overflow`, async ({ page }) => {
    await page.setViewportSize({ width, height: width < 768 ? 664 : 900 });
    const longLink = "https://example.com/" + "a".repeat(210);
    await mockRoots(page, [{ ...root, content: longLink }]);
    await page.goto(momentUrl);
    const trigger = page.getByRole("button", { name: /Open \d+ comments/ });
    await trigger.press("Enter");
    const sheet = page.getByRole("dialog", { name: /^Comments\b/ });
    await expect(sheet).toHaveAttribute("data-placement", width >= 1024 ? "right" : "bottom");
    const text = sheet.getByText(longLink, { exact: true });
    await expect(text).toHaveCSS("font-size", "15px");
    expect(await text.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
    await sheet.locator("#comment-101").getByRole("button", { name: "Reply", exact: true }).click();
    const composer = page.getByRole("dialog", { name: "Reply to reader" });
    const editor = composer.locator('[contenteditable="true"]');
    await expect(editor).toHaveCSS("font-size", "15px");
    await expect(editor).toHaveCSS("line-height", "24px");
    await expect(composer.getByRole("button", { name: "Emoji", exact: true })).toBeVisible();
    await composer.getByRole("button", { name: "Cancel", exact: true }).click();
    await sheet.getByRole("button", { name: "Close", exact: true }).press("Enter");
    await expect(trigger).toBeFocused();
  });
}

test("retries one logical submission and keeps the draft after a temporary failure", async ({
  page,
}) => {
  await signIn(page);
  await mockRoots(page);
  const keys: string[] = [];
  const message = "One submission across two attempts";
  await page.route("**/api/v1/public/comments/moment", (route) => {
    keys.push(route.request().headers()["idempotency-key"]);
    return keys.length === 1
      ? route.fulfill({ status: 503, json: { code: 503, message: "Unavailable" } })
      : route.fulfill({ json: envelope({ id: 105, status: "PENDING" }) });
  });

  await page.goto(momentUrl);
  await page.getByRole("button", { name: "Open 0 comments" }).click();
  await page.getByRole("button", { name: "Write a comment" }).click();
  const editor = page.locator('[contenteditable="true"]');
  await editor.fill(message);
  const submit = page.getByRole("button", { name: "Post comment" });
  await submit.click();
  await expect(page.getByText(/your draft is still here/i)).toBeVisible();
  await expect(editor).toHaveText(message);
  await submit.click();
  await expect(editor).toBeHidden();
  expect(keys).toHaveLength(2);
  expect(keys[0]).toBeTruthy();
  expect(keys[0]).toBe(keys[1]);
  const list = page.getByRole("dialog", { name: /^Comments\b/ });
  await expect(list.getByText(message, { exact: true })).toHaveCount(1);
  await expect(list.getByText("Failed to send")).toHaveCount(0);
});

test("opens a copied reply link with its thread expanded", async ({ page }) => {
  await mockRoots(page);
  await mockAnchor(page);
  await page.goto(`${momentUrl}#comment-104`);
  const sheet = page.getByRole("dialog", { name: /^Comments\b/ });
  await expect(sheet.getByText("Original comment", { exact: true })).toBeVisible();
  await expect(sheet.locator("#comment-104")).toContainText("Target reply");
  await expect(sheet.locator("#comment-104")).toBeInViewport();
});

test("opens an existing Moment reply notification at the same reply link", async ({ page }) => {
  await signIn(page);
  await mockRoots(page);
  await mockAnchor(page);
  await page.route("**/api/v1/user/notifications?**", (route) =>
    route.fulfill({
      json: envelope(
        pageResult([
          {
            id: 1,
            type: "COMMENT_REPLY",
            title: "New reply to your comment",
            content: "A reader replied.",
            read: true,
            saved: false,
            createdAt: "2026-10-01T12:00:00Z",
            link: "/moments#comment-104",
            context: { objectType: "COMMENT", objectId: 104, actorId: null, action: "VIEW" },
          },
        ])
      ),
    })
  );
  await page.goto("/notifications");
  await page.getByText("New reply to your comment", { exact: true }).click();
  await expect(page).toHaveURL(/\/moments\/entry\/809#comment-104$/);
  await expect(
    page.getByRole("dialog", { name: /^Comments\b/ }).locator("#comment-104")
  ).toContainText("Target reply");
});
