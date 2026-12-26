import { expect, test } from "@playwright/test";

const postId = 417;
const postPath = `/api/v1/admin/posts/${postId}`;
const date = "2026-11-19T04:00:00";

const article = {
  id: postId,
  slug: "personal-article",
  title: "Personal article",
  content: '{"type":"doc","content":[{"type":"paragraph"}]}',
  contentType: "JSON",
  status: "DRAFT",
  isFeatured: false,
  views: 0,
  likesCount: 0,
  favoritesCount: 0,
  authorName: "owner",
  category: null,
  series: null,
  seriesOrder: null,
  createdAt: date,
  updatedAt: date,
};

test.use({ locale: "en-US", actionTimeout: 10_000 });

test.beforeEach(async ({ page }) => {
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
});

for (const [width, colorScheme] of [
  [1440, "light"],
  [390, "dark"],
] as const) {
  test(`existing article settings keep publishing controls without history at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 840 });
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    await page.addInitScript((mode) => {
      localStorage.setItem("odyssey_theme_variant", "glass");
      localStorage.setItem("odyssey_theme_mode", mode);
    }, colorScheme);
    const historyRequests: string[] = [];
    await page.route("**/api/v1/**", async (route) => {
      const { pathname } = new URL(route.request().url());
      const fulfill = (data: unknown) =>
        route.fulfill({ json: { code: 200, message: "OK", data } });
      if (pathname.startsWith(`${postPath}/revisions`)) {
        historyRequests.push(pathname);
        return route.fulfill({ status: 404 });
      }
      if (pathname === postPath) return fulfill(article);
      if (pathname === "/api/v1/user/me") return fulfill({ id: 1, username: "owner" });
      if (pathname.endsWith("/unread/count")) return fulfill(0);
      if (pathname.includes("/editor-drafts/")) return fulfill(null);
      return route.fallback();
    });
    await page.goto(`/test/rich-text?modal=1&postId=${postId}`);
    await page.getByRole("button", { name: "Open editor", exact: true }).click();
    const editor = page.getByRole("dialog", { name: "Edit article", exact: true });
    await editor.getByRole("button", { name: "Open settings" }).press("Enter");
    await expect(editor.getByRole("textbox", { name: /^Title/ })).toHaveValue(article.title);
    await expect(page.locator("html")).toHaveAttribute("data-theme", `glass-${colorScheme}`);
    const schedule = editor.getByRole("button", { name: "Schedule publish" });
    await schedule.scrollIntoViewIfNeeded();
    await expect(schedule).toBeInViewport();
    await expect(editor.getByRole("button", { name: "Save Draft", exact: true })).toBeInViewport();
    await expect(editor.getByText(/Version history|Compare versions|Restore version/)).toHaveCount(
      0
    );
    expect(await editor.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    await expect(editor.getByRole("button", { name: "Publish", exact: true })).toBeInViewport();
    expect(historyRequests).toEqual([]);
  });
}
