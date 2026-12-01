import { expect, test } from "@playwright/test";

const links = Array.from({ length: 12 }, (_, index) => ({
  id: index + 1,
  name: `Link ${index + 1}`,
  description: "A published link with a useful description.",
  url: `https://example.com/link-${index + 1}`,
  status: "APPROVED",
  sortOrder: index,
  isPublished: true,
  createdAt: "2026-10-01T00:00:00Z",
  updatedAt: "2026-10-01T00:00:00Z",
}));

const posts = links.map(({ id }) => ({
  id,
  title: `Essay ${id}`,
  slug: `essay-${id}`,
  summary: "A published essay with a useful summary.",
  category: null,
  views: 0,
  likesCount: 0,
}));

test.use({ locale: "en-US" });

test("home reveals more real content as its container grows without refetching", async ({
  page,
}, testInfo) => {
  test.setTimeout(90_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const requests = { projects: 0, links: 0, writing: 0 };
  await page.route("**/api/v1/**", (route) => {
    const url = new URL(route.request().url());
    let data: unknown;
    if (url.pathname === "/api/v1/public/projects") {
      requests.projects += 1;
      data = [];
    } else if (url.pathname === "/api/v1/public/friend-links") {
      requests.links += 1;
      data = links;
    } else if (url.pathname.endsWith("/featured")) {
      requests.writing += 1;
      expect(url.searchParams.get("size")).toBe("12");
      data = { list: posts, total: 12, page: 0, size: 12, totalPages: 1 };
    } else if (url.pathname === "/api/v1/public/moments") {
      data = { list: [], total: 0, page: 0, size: 18, totalPages: 0 };
    } else {
      return route.fulfill({ status: 503, json: { message: "Unmocked API request" } });
    }
    return route.fulfill({ json: { code: 200, message: "OK", data } });
  });

  await page.setViewportSize({ width: 390, height: 844 });
  const pageview = page.waitForRequest(
    (request) =>
      request.url().endsWith("/api/v1/public/analytics/pageviews") && request.method() === "POST"
  );
  await page.goto("/");
  await pageview;
  expect(requests).toEqual({ projects: 0, links: 0, writing: 0 });

  const slides = page.getByTestId("home-writing-slide");
  await page.locator("#writing-title").scrollIntoViewIfNeeded();
  await expect(slides).toHaveCount(12);
  expect(requests.writing).toBe(1);

  const linkGrid = page.getByTestId("home-links-grid");
  await page.locator("#friend-links-showcase-title").scrollIntoViewIfNeeded();
  await expect(linkGrid.getByRole("listitem", { includeHidden: true })).toHaveCount(6);

  for (const viewport of [
    { width: 390, carousel: 1 },
    { width: 820, carousel: 2 },
    { width: 1440, carousel: 4 },
    { width: 1920, carousel: 6 },
    { width: 2560, carousel: 6 },
    { width: 390, carousel: 1 },
  ]) {
    await page.setViewportSize({ width: viewport.width, height: 900 });
    await expect(linkGrid.locator(":scope > li:visible")).toHaveCount(viewport.width < 640 ? 4 : 6);
    await expect(page.getByTestId("home-explore-grid").getByRole("link")).toHaveCount(5);
    await expect
      .poll(async () => {
        const widths = await slides.first().evaluate((slide) => ({
          slide: slide.getBoundingClientRect().width,
          track: slide.parentElement!.getBoundingClientRect().width,
        }));
        return Math.round(widths.track / widths.slide);
      })
      .toBe(viewport.carousel);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true
    );
    await page
      .locator("#writing")
      .screenshot({ path: testInfo.outputPath(`writing-${viewport.width}.png`) });
  }

  expect(requests).toEqual({ projects: 0, links: 1, writing: 1 });
  await page.locator("#writing").scrollIntoViewIfNeeded();
  await expect(page.locator("#writing").getByRole("button", { name: /next/i })).toBeEnabled();
  await page.locator("#writing").getByRole("button", { name: /next/i }).click();
  await expect(page.locator("#writing").getByRole("button", { name: /previous/i })).toBeEnabled();
});
