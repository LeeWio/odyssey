import { expect, test } from "@playwright/test";

import { mobileArticle } from "./fixtures/articles";

test.use({ contextOptions: { reducedMotion: "reduce" }, actionTimeout: 10_000 });

for (const [locale, stage, rejected, all] of [
  ["en", "Stage", "Rejected", "All stages"],
  ["zh", "阶段", "已拒绝", "全部阶段"],
] as const) {
  test(`filters the full article list by the rejected stage in ${locale}`, async ({
    page,
    baseURL,
  }) => {
    await page.context().addCookies([{ name: "odyssey_locale", value: locale, url: baseURL! }]);
    await page.addInitScript(() => {
      localStorage.setItem(
        "odyssey_auth",
        JSON.stringify({
          accessToken: "test",
          username: "editor",
          roles: ["ROLE_ADMIN"],
          isAuthenticated: true,
          permissions: [],
        })
      );
    });
    await page.route("**/api/v1/user/me", (route) =>
      route.fulfill({ json: { code: 200, message: "OK", data: { id: 1, username: "editor" } } })
    );
    const statuses: (string | null)[] = [];
    await page.route("**/api/v1/admin/posts?**", (route) => {
      const params = new URL(route.request().url()).searchParams;
      expect(params.get("page")).toBe("0");
      const status = params.get("status");
      statuses.push(status);
      const post =
        status === "REJECTED"
          ? { ...mobileArticle, id: 322, status, title: "Rejected article fixture" }
          : mobileArticle;
      return route.fulfill({
        json: {
          code: 200,
          message: "OK",
          data: {
            list: [post],
            page: 0,
            size: 30,
            total: 1,
            totalPages: 1,
          },
        },
      });
    });
    await page.goto("/?dashboard=%2Fposts");
    const row = page.getByRole("row").filter({ hasText: "Rejected article fixture" });
    await expect(page.getByRole("row").filter({ hasText: mobileArticle.title })).toBeVisible();
    await page.getByRole("button", { name: stage, exact: true }).click();
    await page.getByRole("menuitemradio", { name: rejected, exact: true }).click();
    await expect(row).toBeVisible();
    await expect(row.getByText(rejected, { exact: true })).toBeVisible();
    await page.getByRole("button", { name: rejected, exact: true }).click();
    await page.getByRole("menuitemradio", { name: all, exact: true }).click();
    await expect(page.getByRole("row").filter({ hasText: mobileArticle.title })).toBeVisible();
    await expect(row).toHaveCount(0);
    expect(statuses).toEqual([null, "REJECTED", null]);
  });
}
