import { expect, test, type CDPSession } from "@playwright/test";

import { designArticle } from "./fixtures/articles";

test.use({ locale: "en-US" });

test("guestbook renders the shared comment system shell", async ({ page }) => {
  await page.goto("/guestbook");

  const comments = page.getByRole("region", { name: "Comments" });
  await expect(comments.getByRole("heading", { name: "Guestbook" })).toBeVisible();
  await expect(comments.getByRole("button", { name: "Choose comment sort" })).toBeVisible();
});

test(
  "article toolbar morphs into comments and follows the grip",
  { tag: "@smoke" },
  async ({ page }) => {
    const reply = "A reply to the article";
    const comment = {
      id: 100,
      content: JSON.stringify({
        type: "doc",
        content: [{ type: "paragraph", content: [{ type: "text", text: reply }] }],
      }),
      replyCount: 0,
      username: "reader",
      createdAt: "2026-10-01T12:00:00Z",
    };
    const rootsPath = `/api/v1/public/comments/post/${designArticle.id}/roots`;
    await page.route(
      (url) => url.pathname === `${rootsPath}/cursor`,
      (route) =>
        route.fulfill({
          json: {
            code: 200,
            message: "OK",
            data: { list: [comment], nextCursor: null, hasMore: false, total: 1 },
          },
        })
    );
    await page.route(
      (url) => [rootsPath, `${rootsPath}/hot`].includes(url.pathname),
      (route) =>
        route.fulfill({
          json: {
            code: 200,
            message: "OK",
            data: { list: [comment], total: 1, page: 0, size: 20, totalPages: 1 },
          },
        })
    );

    await page.goto(`/single/${designArticle.slug}`);
    await expect(page.locator("[data-article-body]")).toBeVisible();
    const trigger = page.getByRole("button", { name: "Open comments", exact: true });
    const shell = page.locator("[data-reading-shell]");
    await expect(trigger).toBeVisible();
    const bottom = await shell.evaluate((el) => el.getBoundingClientRect().bottom);
    await trigger.press("Enter");
    const comments = page.getByRole("region", { name: "Article comments" });
    await expect(comments.getByRole("heading", { name: "Comments 1", exact: true })).toBeVisible();
    await expect(comments.getByText(reply, { exact: true })).toBeVisible();
    await expect(page.locator('[data-slot="sheet-overlay"]')).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Open comments", exact: true })).toHaveCount(0);
    await expect(comments.locator('[data-slot="close-button"]')).toHaveCount(0);
    const handle = comments.locator("[data-slot='sheet-handle']");
    await expect(handle).toBeFocused();
    await handle.hover();
    const open = await shell.evaluate((el) => el.getBoundingClientRect().height);
    await expect(handle).toBeVisible();
    const box = await handle.boundingBox();
    if (!box) throw new Error("Comment handle has no box");
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 18, { steps: 4 });
    await expect
      .poll(() => shell.evaluate((el) => el.getBoundingClientRect().height))
      .toBeLessThan(open - 10);
    expect(await shell.evaluate((el) => el.getBoundingClientRect().bottom)).toBeCloseTo(bottom);
    await page.mouse.up();
    await expect
      .poll(() => shell.evaluate((el) => el.getBoundingClientRect().height))
      .toBeCloseTo(open, 0);
    await handle.hover();
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 72, { steps: 8 });
    await page.mouse.up();
    await expect(comments).toHaveCount(0);
    await expect(trigger).toBeFocused();
  }
);

async function swipe(input: CDPSession, x: number, fromY: number, toY: number) {
  await input.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x, y: fromY }],
  });
  try {
    for (let step = 1; step <= 8; step++) {
      await input.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x, y: Math.round(fromY + ((toY - fromY) * step) / 8) }],
      });
    }
  } finally {
    await input.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  }
}

test.describe("Article comments on touch screens", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 320, height: 664 } });

  test("article grip closes the panel without moving the page", async ({ page, context }) => {
    await page.goto(`/single/${designArticle.slug}`);
    const trigger = page.getByRole("button", { name: "Open comments" });
    await trigger.tap();
    const handle = page
      .getByRole("region", { name: "Article comments" })
      .locator("[data-slot='sheet-handle']");
    await handle.tap({ trial: true });
    const initialScroll = await page.evaluate(() => scrollY);
    const bounds = (await handle.boundingBox())!;
    const input = await context.newCDPSession(page);
    try {
      await swipe(input, 160, Math.round(bounds.y + bounds.height / 2), 590);
    } finally {
      await input.detach();
    }
    await expect(trigger).toBeFocused();
    await expect(handle).toBeHidden();
    expect(await page.evaluate(() => scrollY)).toBe(initialScroll);

    await trigger.tap();
    await handle.tap();
    await expect(trigger).toBeFocused();
    await expect(handle).toBeHidden();
  });
});

test.describe("Moment comments on touch screens", () => {
  test.use({ hasTouch: true, isMobile: true });

  for (const width of [320, 390]) {
    test(`handle drag closes the sheet and the body scrolls at ${width}px`, async ({
      page,
      context,
    }) => {
      await page.setViewportSize({ width, height: 664 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      const comments = Array.from({ length: 16 }, (_, index) => ({
        id: index + 100,
        content: JSON.stringify({
          type: "doc",
          content: [
            {
              type: "paragraph",
              content: [{ type: "text", text: `Comment ${index + 1} for the scrolling fixture.` }],
            },
          ],
        }),
        replyCount: 0,
        username: "reader",
        createdAt: "2026-10-01T12:00:00Z",
      }));
      const rootsPath = "/api/v1/public/comments/moment/809/roots";
      await page.route(
        (url) => [rootsPath, `${rootsPath}/cursor`, `${rootsPath}/hot`].includes(url.pathname),
        (route) =>
          route.fulfill({
            json: {
              code: 200,
              message: "OK",
              data: {
                list: comments,
                total: comments.length,
                page: 0,
                size: 20,
                totalPages: 1,
                nextCursor: null,
                hasMore: false,
              },
            },
          })
      );

      await page.goto("/moments/entry/809");
      const trigger = page.getByRole("button", { name: "Open 0 comments" });
      await trigger.focus();
      const initialScroll = await page.evaluate(() => scrollY);
      await trigger.press("Enter");
      const sheet = page.getByRole("dialog", { name: /^Comments\b/ });
      await expect(sheet.getByText("Comment 1 for the scrolling fixture.")).toBeVisible();
      const handle = sheet.locator('[data-slot="sheet-handle"]');
      const body = sheet.locator('[data-slot="sheet-body"]');
      await expect(handle).toHaveCSS("touch-action", "none");

      const input = await context.newCDPSession(page);
      try {
        const bounds = (await body.boundingBox())!;
        const center = Math.round(bounds.x + bounds.width / 2);
        await swipe(
          input,
          center,
          Math.round(bounds.y + bounds.height * 0.8),
          Math.round(bounds.y + bounds.height * 0.2)
        );
        await expect.poll(() => body.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
        await expect(sheet).toBeVisible();

        const handleBounds = (await handle.boundingBox())!;
        await swipe(input, width / 2, Math.round(handleBounds.y + handleBounds.height / 2), 644);
        await expect(sheet).toBeHidden();
      } finally {
        await input.detach();
      }
      await expect(trigger).toBeFocused();
      await expect.poll(() => page.evaluate(() => scrollY)).toBe(initialScroll);

      await trigger.press("Enter");
      await expect(sheet.getByRole("button", { name: "Close", exact: true })).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(sheet).toBeHidden();
      await expect(trigger).toBeFocused();
    });
  }
});

test("inserts an emoji from the toolbar and colon picker inside the Moment comment sheet", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 664 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    localStorage.setItem(
      "odyssey_auth",
      JSON.stringify({
        accessToken: "comment-emoji-test",
        username: "reader",
        roles: ["ROLE_USER"],
        permissions: [],
        isAuthenticated: true,
      })
    );
  });
  const rootsPath = "/api/v1/public/comments/moment/809/roots";
  const envelope = (data: unknown) => ({ code: 200, message: "OK", data });
  let saved = "";
  await page.route(
    (url) => [rootsPath, `${rootsPath}/cursor`, `${rootsPath}/hot`].includes(url.pathname),
    (route) =>
      route.fulfill({
        json: envelope({
          list: saved
            ? [{ id: 101, username: "reader", content: saved, createdAt: "2026-10-01T12:00:00Z" }]
            : [],
          total: saved ? 1 : 0,
          page: 0,
          size: 20,
          totalPages: saved ? 1 : 0,
          nextCursor: null,
          hasMore: false,
        }),
      })
  );
  await page.route("**/api/v1/public/comments/moment", (route) => {
    saved = route.request().postDataJSON().content;
    return route.fulfill({ json: envelope({ id: 101, status: "APPROVED" }) });
  });

  await page.goto("/moments/entry/809");
  await page.getByRole("button", { name: "Open 0 comments" }).click();
  const sheet = page.getByRole("dialog", { name: /^Comments\b/ });
  await sheet.getByRole("button", { name: "Write a comment" }).click();
  const editor = page.locator('[contenteditable="true"]');
  const emojiSearch = page.getByRole("searchbox", { name: "Search emoji" });

  await page.getByRole("button", { name: "Emoji", exact: true }).click();
  await expect(emojiSearch).toBeVisible();
  await emojiSearch.fill("grinning face");
  await page.getByRole("option", { name: "😀", exact: true }).click();
  await expect(editor).toHaveText("😀");
  await expect(emojiSearch).toBeHidden();
  await expect(editor).toBeFocused();

  await editor.press("End");
  await editor.press("Space");
  await editor.press("Shift+Semicolon");
  await expect(emojiSearch).toBeFocused();
  await emojiSearch.press("Escape");
  await expect(emojiSearch).toBeHidden();
  await expect(editor).toBeFocused();
  await editor.press("Backspace");
  await editor.press("Shift+Semicolon");
  await expect(emojiSearch).toBeFocused();
  const picker = page.locator(".emoji-picker__popover").filter({ has: emojiSearch });
  await expect(picker).toBeInViewport({ ratio: 1 });
  await emojiSearch.fill("rocket");
  await page.getByRole("option", { name: "🚀", exact: true }).click();
  await expect(editor).toHaveText(/😀\s🚀/);
  await expect(editor).not.toContainText(":");

  await page.getByRole("button", { name: "Post comment", exact: true }).click();
  await expect(editor).toBeHidden();
  const comment = sheet.locator("#comment-101");
  await expect(comment).toContainText(/😀\s🚀/);
  expect(
    JSON.parse(saved).content[0].content.filter(({ type }: { type: string }) => type === "emoji")
  ).toHaveLength(2);

  await comment.getByRole("button", { name: "Reply", exact: true }).click();
  await editor.press("Shift+Semicolon");
  await expect(emojiSearch).toBeFocused();
  await emojiSearch.fill("rocket");
  await page.getByRole("option", { name: "🚀", exact: true }).click();
  await expect(editor).toHaveText(/🚀/);
});
