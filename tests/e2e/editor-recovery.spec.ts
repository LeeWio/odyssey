import { test, expect, type BrowserContext } from "@playwright/test";

test.use({ locale: "en-US", contextOptions: { reducedMotion: "reduce" } });

async function setup(context: BrowserContext) {
  const content = {
    type: "doc",
    content: [{ type: "paragraph", content: [{ type: "text", text: "Saved baseline" }] }],
  };
  let saved = {
    content,
    postData: { title: "Baseline", content: JSON.stringify(content) },
    revision: "1",
    savedAt: "2026-12-25T00:00:00Z",
  };
  let offline = false;
  let writes = 0;
  await context.addInitScript(() =>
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
  await context.route("**/api/v1/**", (route) => {
    const url = new URL(route.request().url());
    const ok = (data: unknown) => route.fulfill({ json: { code: 200, message: "OK", data } });
    if (url.pathname.endsWith("/user/me")) return ok({ id: 1, username: "writer" });
    if (!url.pathname.endsWith("/editor-drafts/new")) return route.fallback();
    if (route.request().method() === "GET") return ok(saved);
    writes++;
    if (offline) return route.abort("internetdisconnected");
    saved = { ...saved, ...route.request().postDataJSON(), revision: String(writes + 1) };
    return ok(saved);
  });
  const open = async () => {
    const page = await context.newPage();
    await page.goto("/test/rich-text?modal=1&postId=new");
    await page.getByRole("button", { name: "Open editor", exact: true }).click();
    return { page, body: page.locator(".tiptap[contenteditable=true]") };
  };
  return {
    open,
    writes: () => writes,
    advanceServer() {
      saved = { ...saved, revision: "99" };
    },
    disconnect: (value: boolean) => {
      offline = value;
    },
  };
}

test("restoration starts a new undo history and the first edit can be undone", async ({
  context,
}) => {
  const session = await setup(context);
  const { page, body } = await session.open();
  await expect(body).toHaveText("Saved baseline");
  await expect(page.getByRole("button", { name: "Undo action", exact: true })).toBeDisabled();
  await body.press("ControlOrMeta+z");
  await expect(body).toHaveText("Saved baseline");
  await body.press("End");
  await page.keyboard.type(" added");
  await expect(body).toContainText("added");
  await body.press("ControlOrMeta+z");
  await expect(body).toHaveText("Saved baseline");
  await expect(page.getByText("Draft saved", { exact: true })).toBeVisible();
  expect(session.writes()).toBe(0);
});

test("failed save survives abrupt tab loss, recovers explicitly and clears after sync", async ({
  context,
}) => {
  const session = await setup(context);
  session.disconnect(true);
  const { page, body } = await session.open();
  await expect(body).toHaveText("Saved baseline");
  await body.fill("Unsynced text");
  await expect(page.getByText(/Draft could not be saved/)).toBeVisible();
  await expect(page.getByText(/Saved on this device/)).toBeVisible();
  await page.close({ runBeforeUnload: false });
  session.disconnect(false);
  const next = await session.open();
  await next.page.getByRole("button", { name: "Recover changes" }).click();
  await expect(next.body).toHaveText("Unsynced text");
  await expect(next.page.getByText("Draft saved", { exact: true })).toBeVisible();
  await next.page.close();
  const last = await session.open();
  await expect(last.body).toHaveText("Unsynced text");
  await expect(last.page.getByRole("alertdialog")).toHaveCount(0);
});

test("restores notes only on the matching article and keeps their text out of draft writes", async ({
  context,
}) => {
  const session = await setup(context);
  const { page, body } = await session.open();
  await expect(body).toHaveText("Saved baseline");
  await body.press("ControlOrMeta+a");
  const tools = async (p: typeof page) => {
    await p.getByRole("button", { name: "Writing tools", exact: true }).click();
    await p.getByRole("tab", { name: "Notes" }).click();
  };
  await tools(page);
  await page.getByRole("textbox", { name: "Personal note" }).fill("My private reminder");
  await page.getByRole("button", { name: "Add note" }).click();
  await expect(page.getByRole("button", { name: "Jump to passage" })).toBeVisible();
  await page.getByRole("button", { name: "Back to writing", exact: true }).click();
  await expect
    .poll(() =>
      page.evaluate(() =>
        Object.values(localStorage).some((s) => s.includes("My private reminder"))
      )
    )
    .toBe(true);
  expect(session.writes()).toBe(0);
  await expect(page.getByRole("dialog", { name: "Writing tools" })).toBeHidden();
  await expect(body).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => page.evaluate(() => getSelection()?.isCollapsed)).toBe(true);
  const request = page.waitForRequest(
    (r) => r.method() === "PUT" && r.url().includes("editor-drafts")
  );
  await page.keyboard.type(" next");
  await expect(body).toHaveText("Saved baseline next");
  expect((await request).postData()).not.toContain("My private reminder");
  await expect(page.getByText("Draft saved", { exact: true })).toBeVisible();
  await page.close();
  const next = await session.open();
  await expect(next.body).toHaveText("Saved baseline next");
  await tools(next.page);
  await expect(next.page.getByText("My private reminder", { exact: true })).toBeVisible();
  await next.page.getByRole("button", { name: "Jump to passage" }).click();
  await expect
    .poll(() => next.page.evaluate(() => getSelection()?.toString()))
    .toBe("Saved baseline");
});

test("denied browser storage does not disable server autosave", async ({ context }) => {
  await context.addInitScript(() =>
    Object.defineProperty(window, "indexedDB", {
      get() {
        throw new Error("Storage blocked");
      },
    })
  );
  const session = await setup(context);
  const { page, body } = await session.open();
  await expect(body).toHaveText("Saved baseline");
  await body.fill("Keep writing");
  await expect(page.getByText("Draft saved", { exact: true })).toBeVisible();
  expect(session.writes()).toBe(1);
});

test("repeated recovery never rebases an unresolved local copy onto a newer draft", async ({
  context,
}) => {
  const session = await setup(context);
  session.disconnect(true);
  const { page, body } = await session.open();
  await expect(body).toHaveText("Saved baseline");
  await body.fill("First offline change");
  await expect(page.getByText(/Draft could not be saved/)).toBeVisible();
  await expect(page.getByText(/Saved on this device/)).toBeVisible();
  await page.close();
  session.disconnect(false);
  session.advanceServer();
  const next = await session.open();
  await next.page.getByRole("button", { name: "Recover changes" }).click();
  await expect(next.page.getByRole("button", { name: "Review server draft" })).toBeVisible();
  await next.body.fill("Second offline change");
  await expect(next.page.getByText(/Saved on this device/)).toBeVisible();
  await next.page.close();
  const last = await session.open();
  await last.page.getByRole("button", { name: "Recover changes" }).click();
  await expect(last.body).toHaveText("Second offline change");
  await expect(last.page.getByRole("button", { name: "Review server draft" })).toBeVisible();
  expect(session.writes()).toBe(1);
});
