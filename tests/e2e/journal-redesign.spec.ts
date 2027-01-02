import { expect, test } from "@playwright/test";
import messages from "../../messages/en.json";
import { journalCategories, story } from "./fixtures/journal";

const envelope = (data: unknown) => ({ code: 200, message: "OK", data });
const topicGrid = (page: import("@playwright/test").Page) => page.getByTestId("journal-topics");
const columns = ["Field notes", "Working systems"].map((name, index) => ({
  id: index + 1,
  name,
  slug: `series-${index + 1}`,
  description: "An ongoing collection of ideas and practical observations.",
  isPublished: true,
  postsCount: 2,
  posts: [story(index + 31), story(index + 33)],
  createdAt: "2026-10-01T00:00:00Z",
}));

test.use({
  locale: "en-US",
  timezoneId: "Asia/Shanghai",
  contextOptions: { reducedMotion: "reduce" },
});

test.beforeEach(async ({ page }) => {
  await page.route("**/api/v1/**", (route) => {
    const url = new URL(route.request().url());
    let data: unknown;
    if (url.pathname.endsWith("/blog/facets")) {
      data = {
        totalPublishedCount: 13,
        categories: journalCategories,
        tags: [{ id: 1, name: "Design", slug: "design", count: 8 }],
        archives: [{ year: 2026, month: 10, count: 13 }],
      };
    } else if (url.pathname.endsWith("/blog/discovery")) {
      data = {
        trending: [story(1), story(2)],
        mostRead: [story(3)],
      };
    } else if (url.pathname.endsWith("/posts/featured")) {
      data = {
        list: [story(1), story(21), story(22), story(23), story(24), story(25)],
        total: 6,
        page: 0,
        size: 8,
        totalPages: 1,
      };
    } else if (url.pathname.endsWith("/columns")) {
      data = columns;
    } else if (url.pathname.includes("/columns/series-")) {
      data = columns.find((column) => url.pathname.endsWith(column.slug));
    } else {
      return route.fulfill({ status: 503, json: { message: "Unmocked API request" } });
    }
    return route.fulfill({ json: envelope(data) });
  });
});

test("topic library adapts across screens without overflowing or losing content", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const topicRequests: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname.endsWith("/posts/digest") && url.searchParams.get("size") === "2") {
      topicRequests.push(url.pathname);
    }
  });
  await page.goto("/single");
  const heading = page.getByRole("heading", {
    name: messages.Journal.title,
    level: 1,
    exact: true,
  });
  const topics = topicGrid(page);
  const topicCards = topics.getByRole("link");
  const readingPicks = page.getByTestId("journal-reading-picks");
  const list = page.getByTestId("journal-latest-list");
  const toolbar = page.getByRole("search", { name: messages.Journal.searchArticles });
  const search = toolbar.getByRole("searchbox");
  const filter = toolbar.getByRole("button", { name: /Filter articles by topic/ });
  await expect(heading).toBeVisible();
  await expect(list.getByRole("article")).toHaveCount(2);
  const leads = list.getByTestId("journal-lead-story");
  await expect(leads).toHaveCount(2);
  await expect(leads.locator("img")).toHaveCount(0);
  await expect(leads.locator('[data-slot="card-description"]')).toHaveCount(2);
  await expect(leads.locator('[data-slot="toggle-button"]')).toHaveCount(2);
  await expect(leads.locator('a:not([data-slot="link"]), a button, button a')).toHaveCount(0);
  await expect(leads.first().getByRole("link", { name: story(1).title })).toHaveAttribute(
    "href",
    "/single/design-story-1"
  );
  await expect(leads.first().getByRole("link", { name: "Odyssey" })).toHaveAttribute(
    "href",
    "/single/authors/Odyssey"
  );
  const copy = leads.first().getByRole("button", { name: messages.ArticleCard.copy });
  await expect(copy).toHaveCSS("opacity", "0");
  await copy.focus();
  await expect(copy).toHaveCSS("opacity", "1");
  await copy.blur();
  await leads.first().hover();
  await expect(copy).toHaveCSS("opacity", "1");
  await expect(topicCards).toHaveCount(3);
  await expect(readingPicks).toBeVisible();
  await expect(filter).toBeEnabled();
  await expect(topics.getByRole("link", { name: "Browse Engineering" })).toHaveAttribute(
    "href",
    "/single/categories/engineering"
  );
  await expect(topics.locator("svg[viewBox='-50 -50 100 100']")).toHaveCount(3);
  await expect(topics.locator("img")).toHaveCount(0);
  await expect(
    page.getByRole("navigation", { name: messages.Journal.indexPagination })
  ).toHaveCount(0);
  expect(topicRequests).toEqual([]);

  for (const width of [320, 390, 820, 1024, 1152, 1440, 1920, 2560]) {
    await page.setViewportSize({ width, height: width <= 390 ? 844 : 1000 });
    await page.evaluate(() => window.scrollTo(0, 0));
    const boxes = await topics.evaluate((grid) =>
      Array.from(grid.children, (card) => {
        const { x, y, width, height } = card.getBoundingClientRect();
        return { x, y, width, height };
      })
    );
    expect(boxes).toHaveLength(3);
    const firstRow = boxes.filter(({ y }) => y === boxes[0].y);
    expect(firstRow).toHaveLength(width >= 1024 ? 3 : width >= 640 ? 2 : 1);
    for (const [index, box] of firstRow.entries()) {
      expect(box.height).toBeCloseTo(firstRow[0].height);
      if (index > 0) {
        const preceding = firstRow[index - 1];
        expect(box.x - preceding.x - preceding.width).toBeGreaterThanOrEqual(30);
      }
    }
    const topicBox = (await topics.boundingBox())!;
    expect(topicBox.width).toBeLessThanOrEqual(1280);
    expect(topicBox.x).toBeCloseTo((width - topicBox.width) / 2);
    const listBox = (await list.boundingBox())!;
    expect(topicBox.y).toBeGreaterThan(listBox.y + listBox.height);
    expect((await readingPicks.boundingBox())!.y).toBeGreaterThan(topicBox.y + topicBox.height);
    const [searchBox, filterBox] = [(await search.boundingBox())!, (await filter.boundingBox())!];
    expect(filterBox.x).toBeGreaterThan(searchBox.x + searchBox.width);
    expect(Math.abs(filterBox.y - searchBox.y)).toBeLessThan(8);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true
    );
    expect(
      await list.evaluate((element) =>
        [...element.querySelectorAll('[role="article"]')].every((article) => {
          const box = article.getBoundingClientRect();
          return [...article.querySelectorAll("h3, a, button")].every((item) => {
            const bounds = item.getBoundingClientRect();
            return bounds.left >= box.left - 1 && bounds.right <= box.right + 1;
          });
        })
      )
    ).toBe(true);
    if (width === 390 || width === 1440) {
      await page.screenshot({ path: testInfo.outputPath(`journal-${width}.png`) });
    }
  }
  const columnsSection = page.getByRole("region", { name: messages.Journal.collections });
  await expect(columnsSection).toBeVisible();
  await columnsSection.scrollIntoViewIfNeeded();
  await columnsSection.getByRole("radio", { name: "Working systems" }).click();
  await expect(
    columnsSection.getByRole("link", { name: messages.Journal.viewColumn })
  ).toHaveAttribute("href", "/columns/series-2");
  await expect(
    page.getByRole("link", { name: messages.Journal.viewArchive, exact: true })
  ).toHaveAttribute("href", "/archive");
});

test("search prioritizes results and reset restores the topic library", async ({ page }) => {
  await page.goto("/single");
  const search = page.getByRole("searchbox", {
    name: messages.Journal.searchArticles,
    exact: true,
  });
  await expect(topicGrid(page)).toHaveCount(1);
  await search.fill("no-matching-entry");
  await expect(topicGrid(page)).toHaveCount(0);
  await expect(page.getByRole("heading", { name: messages.Journal.noResultsTitle })).toBeVisible();
  await expect(page.locator('section[aria-labelledby="columns-title"]')).toHaveCount(0);
  await page.getByRole("button", { name: messages.Journal.clearFilters, exact: true }).click();
  await expect(search).toHaveValue("");
  await expect(page).toHaveURL(/\/single$/);
  await expect(topicGrid(page)).toHaveCount(1);
  await expect(page.getByTestId("journal-latest-list").getByRole("article")).toHaveCount(2);
  await page.getByRole("link", { name: /^All Articles/ }).click();
  await expect(page).toHaveURL(/view=all/);
  const list = page.getByTestId("journal-latest-list");
  await expect(list.getByRole("article")).toHaveCount(12);
  await expect(list.getByRole("heading", { name: "October 2026" })).toBeVisible();
  await expect(list.getByRole("link", { name: story(5).title, exact: true })).toHaveAttribute(
    "href",
    "/single/design-story-5"
  );
  const pagination = page.getByRole("navigation", { name: messages.Journal.indexPagination });
  const listBox = (await list.boundingBox())!;
  expect((await pagination.boundingBox())!.y).toBeGreaterThanOrEqual(listBox.y + listBox.height);
  await page.getByRole("button", { name: messages.Journal.next, exact: true }).click();
  await expect(page).toHaveURL(/page=2/);
  await expect(topicGrid(page)).toHaveCount(0);
  await expect(page.getByTestId("journal-lead-story")).toHaveCount(0);
  await expect(page.getByTestId("journal-latest-list").getByRole("article")).toHaveCount(1);
  await page.getByRole("button", { name: messages.Journal.previous, exact: true }).click();
  await expect(page).toHaveURL(/\/single\?view=all$/);
  await expect(list.getByRole("article")).toHaveCount(12);
  await page.getByRole("link", { name: messages.Journal.backToOverview }).click();
  await expect(page).toHaveURL(/\/single$/);
  await expect(topicGrid(page)).toBeVisible();
});

test("defers featured stories until the lower journal content approaches the viewport", async ({
  page,
}) => {
  const featuredRequests: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname.endsWith("/posts/featured")) featuredRequests.push(url.toString());
  });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/single");
  await expect(page.getByTestId("journal-latest-list").getByRole("article")).toHaveCount(2);
  expect(featuredRequests).toEqual([]);

  await page
    .getByRole("navigation", { name: messages.Journal.browseArchive })
    .scrollIntoViewIfNeeded();
  await expect
    .poll(() => featuredRequests.length, {
      message: "featured stories should load near the footer",
    })
    .toBe(1);
  expect(new URL(featuredRequests[0]!).search).toBe("?page=0&size=8");
  const featured = page.getByRole("region", {
    name: messages.Journal.featuredStories,
    exact: true,
  });
  await expect(featured.getByRole("link")).toHaveCount(4);
  await featured.getByRole("button", { name: messages.Journal.moreFeaturedStories }).click();
  await expect(featured.getByRole("link")).toHaveCount(5);
  await expect(featured.getByRole("link", { name: story(1).title, exact: true })).toHaveCount(0);
  await featured.getByRole("button", { name: messages.Journal.showLess }).click();
  await expect(featured.getByRole("link")).toHaveCount(4);
  await page.getByRole("radio", { name: messages.Journal.mostRead }).click();
  await expect(
    page.getByRole("listbox", { name: messages.Journal.mostRead }).getByRole("option")
  ).toHaveCount(1);
});

test("topic and article text remain readable in every theme without cover photos", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/single");
  await expect(topicGrid(page).getByRole("link")).toHaveCount(3);
  for (const view of ["/single", "/single?view=all"]) {
    if (view !== "/single") await page.goto(view);
    const list = page.getByTestId("journal-latest-list");
    await expect(list.getByRole("article")).toHaveCount(view === "/single" ? 2 : 12);
    await expect(list.locator("img")).toHaveCount(0);
    for (const variant of ["default", "mouve", "glass", "brutalism"]) {
      for (const mode of ["light", "dark"]) {
        await page.evaluate(
          ({ variant, mode }) => {
            const root = document.documentElement;
            const themeName = variant === "default" ? mode : `${variant}-${mode}`;
            root.dataset.theme = themeName;
            root.classList.toggle("dark", mode === "dark");
            root.classList.toggle("light", mode === "light");
          },
          { variant, mode }
        );
        const measureContrast = () =>
          page.evaluate(() => {
            const canvas = document.createElement("canvas");
            canvas.width = canvas.height = 1;
            const context = canvas.getContext("2d")!;
            const paint = (color: string) => {
              context.fillStyle = color;
              context.fillRect(0, 0, 1, 1);
            };
            const brightness = () => {
              const channels = [...context.getImageData(0, 0, 1, 1).data].slice(0, 3);
              const [r, g, b] = channels.map((channel) => {
                const value = channel / 255;
                return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
              });
              return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
            };
            const articles = [
              ...document.querySelectorAll('[data-testid="journal-topics"] a'),
              ...document.querySelectorAll('[data-testid="journal-latest-list"] [role="article"]'),
            ];
            return Math.min(
              ...articles.flatMap((article) =>
                Array.from(
                  article.querySelectorAll(
                    'h3, a, time, span:not(:has(*)), [data-slot="typography"]'
                  ),
                  (text) => {
                    context.clearRect(0, 0, 1, 1);
                    paint(getComputedStyle(document.body).backgroundColor);
                    paint(getComputedStyle(article).backgroundColor);
                    const background = brightness();
                    paint(getComputedStyle(text).color);
                    const foreground = brightness();
                    return (
                      (Math.max(background, foreground) + 0.05) /
                      (Math.min(background, foreground) + 0.05)
                    );
                  }
                )
              )
            );
          });
        await expect
          .poll(measureContrast, { message: `${variant}-${mode}` })
          .toBeGreaterThanOrEqual(4.5);
        await page.screenshot({
          path: testInfo.outputPath(
            `journal-${view === "/single" ? "overview" : "index"}-${variant}-${mode}.png`
          ),
        });
      }
    }
  }
});

test("all stories retain reading links, dates, and actions without thumbnails @smoke", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/single?view=all");
  const card = page
    .getByTestId("journal-latest-list")
    .getByRole("article", { name: story(3).title, exact: true });
  const link = card.getByRole("link", { name: story(3).title, exact: true });
  await expect(card.locator("img")).toHaveCount(0);
  await expect(card.getByRole("button", { name: messages.ArticleCard.actions })).toBeVisible();
  for (const width of [320, 390, 820, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true
    );
    const longTitle = page.getByRole("link", { name: story(4).title, exact: true });
    expect(await longTitle.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(link).toHaveAttribute("href", "/single/design-story-3");
  await link.focus();
  await expect(link).toBeFocused();
  await expect(card.locator("time")).toHaveAttribute("datetime", story(3).publishedAt);
  await expect(card.locator("time")).toHaveText("Oct 1, 2026");
  expect(errors).toEqual([]);
  await page.screenshot({ path: testInfo.outputPath("journal-monthly-index.png") });
});
