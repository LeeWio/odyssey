import { expect, test } from "@playwright/test";
import { designArticle } from "./fixtures/articles";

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

const posts = links.slice(0, 3).map(({ id }) => ({
  id,
  title: id === 1 ? "Designing a Recommendation Surface That Does Not Feel Random" : `Essay ${id}`,
  slug: id === 2 ? designArticle.slug : `essay-${id}`,
  summary: "A published essay with a useful summary.",
  category: null,
  views: 0,
  likesCount: 0,
}));

test.use({ locale: "en-US" });

test("home keeps three illustrated essays and adapts the layout without refetching", async ({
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
      expect(url.searchParams.get("size")).toBe("3");
      data = { list: posts, total: 3, page: 0, size: 3, totalPages: 1 };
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

  const grid = page.getByTestId("home-writing-grid");
  const cards = grid.getByRole("link");
  await page.locator("#writing-title").scrollIntoViewIfNeeded();
  await expect(cards).toHaveCount(3);
  for (const [index, post] of posts.entries()) {
    await expect(cards.nth(index)).toHaveAccessibleName(post.title);
    await expect(cards.nth(index)).toHaveAttribute("href", `/single/${post.slug}`);
  }
  await expect(page.locator("#writing").getByRole("link", { name: "Browse all" })).toHaveAttribute(
    "href",
    "/single"
  );
  expect(requests.writing).toBe(1);

  const linkGrid = page.getByTestId("home-links-grid");
  await page.locator("#friend-links-showcase-title").scrollIntoViewIfNeeded();
  await expect(linkGrid.getByRole("listitem", { includeHidden: true })).toHaveCount(6);

  for (const width of [390, 768, 820, 1440, 1920, 2560, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(linkGrid.locator(":scope > li:visible")).toHaveCount(width < 640 ? 4 : 6);
    await expect(page.getByTestId("home-explore-grid").getByRole("link")).toHaveCount(5);
    const positions = await cards.evaluateAll((elements) =>
      elements.map((element) => {
        const { top, left, width } = element.getBoundingClientRect();
        return {
          top,
          left,
          width: Math.round(width),
          summary: element.querySelector("p")!.getBoundingClientRect().top,
        };
      })
    );
    const desktop = width >= 768;
    expect(new Set(positions.map((p) => p.top)).size).toBe(desktop ? 1 : 3);
    expect(new Set(positions.map((p) => p.left)).size).toBe(desktop ? 3 : 1);
    expect(new Set(positions.map((p) => p.width)).size).toBe(1);
    if (desktop) expect(new Set(positions.map((p) => p.summary)).size).toBe(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true
    );
    await page
      .locator("#writing")
      .screenshot({ path: testInfo.outputPath(`writing-${width}.png`) });
  }

  expect(requests).toEqual({ projects: 0, links: 1, writing: 1 });
  await cards.first().focus();
  await page.keyboard.press("Tab");
  await expect(cards.nth(1)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(`/single/${designArticle.slug}`, { timeout: 30_000 });
  await expect(page.locator("[data-article-body]")).toBeVisible();
});

test("two featured articles stay centered and load only their light illustrations", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(() => localStorage.setItem("odyssey_theme_mode", "light"));
  await page.emulateMedia({ reducedMotion: "reduce" });
  const illustrations = new Set<string>();
  page.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (path.startsWith("/home/writing/")) illustrations.add(path);
  });
  await page.route("**/api/v1/public/blog/posts/featured?**", (route) =>
    route.fulfill({
      json: {
        code: 200,
        message: "OK",
        data: { list: posts.slice(0, 2), total: 2, page: 0, size: 3, totalPages: 1 },
      },
    })
  );
  await page.goto("/");
  await page.locator("#writing-title").scrollIntoViewIfNeeded();
  const grid = page.getByTestId("home-writing-grid");
  const cards = grid.getByRole("link");
  await expect(cards).toHaveCount(2);
  await expect
    .poll(() =>
      grid
        .locator("img")
        .evaluateAll((images) =>
          images.every((image) => image instanceof HTMLImageElement && image.naturalWidth > 0)
        )
    )
    .toBe(true);
  expect(illustrations).toEqual(
    new Set(["/home/writing/product-light.webp", "/home/writing/engineering-light.webp"])
  );
  const [first, second] = await cards.evaluateAll((links) =>
    links.map((link) => link.getBoundingClientRect().toJSON())
  );
  expect(first.width).toBeLessThanOrEqual(352);
  expect(first.left).toBeCloseTo(1440 - second.right, 0);
});
