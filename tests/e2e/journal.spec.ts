import { expect, test as base, type Page } from "@playwright/test";
import { JOURNAL_PAGE_SIZE } from "../../lib/features/post/journal-query";
import { journalFallbackPrefix } from "./fixtures/journal";

const test = base.extend<{ browserErrors: string[] }>({
  browserErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await use(errors);
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
});
const envelope = (data: unknown) => ({ code: 200, message: "OK", data });
const article = (id: number, title: string, saved = false) => ({
  id,
  title,
  slug: `journal-${id}`,
  status: "PUBLISHED",
  isFeatured: false,
  views: 10,
  likesCount: 0,
  favoritesCount: 0,
  isInReadingList: saved,
  category: null,
  series: null,
  seriesOrder: null,
  publishedAt: "2026-09-01T00:00:00Z",
  createdAt: "2026-09-01T00:00:00Z",
  updatedAt: "2026-09-01T00:00:00Z",
});
const result = (list: unknown[], page = 0, total = list.length) =>
  envelope({
    list,
    page,
    size: JOURNAL_PAGE_SIZE,
    total,
    totalPages: Math.ceil(total / JOURNAL_PAGE_SIZE),
  });
const endpoint = "**/api/v1/public/blog/posts/digest?**";
const keyword = (text: string) => `${journalFallbackPrefix}${text}`;
const latest = (page: Page) => page.getByRole("region", { name: "Search results", exact: true });
const signIn = (page: Page) =>
  page.addInitScript(() =>
    localStorage.setItem(
      "odyssey_auth",
      JSON.stringify({
        accessToken: "journal-test",
        username: "reader",
        roles: ["ROLE_USER"],
        permissions: [],
        isAuthenticated: true,
      })
    )
  );

test.use({ locale: "en-US", contextOptions: { reducedMotion: "reduce" } });
test.beforeEach(async ({ page }) => {
  await page.route("**/api/v1/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/v1/user/me")
      return route.fulfill({ json: envelope({ id: 1, username: "reader" }) });
    if (path.endsWith("/unread/count")) return route.fulfill({ json: envelope(0) });
    if (path.endsWith("/library/overview"))
      return route.fulfill({
        json: envelope({ continueReading: [], recentFavorites: [], recommendations: [] }),
      });
    if (path.endsWith("/posts/featured")) return route.fulfill({ json: result([]) });
    if (path.endsWith("/blog/discovery"))
      return route.fulfill({ json: envelope({ trending: [], mostRead: [], categoryGroups: [] }) });
    if (path.endsWith("/blog/facets"))
      return route.fulfill({
        json: envelope({
          totalPublishedCount: 12,
          categories: [{ id: 1, name: "Systems", slug: "systems", count: 12 }],
        }),
      });
    if (path.endsWith("/columns")) return route.fulfill({ json: envelope([]) });
    return route.fulfill({ status: 503, json: { message: "Unmocked request" } });
  });
});

test("retired blog links permanently redirect to the journal with their filters", async ({
  page,
}) => {
  let parameters: URLSearchParams | undefined;
  await page.route(endpoint, (route) => {
    parameters = new URL(route.request().url()).searchParams;
    const original = {
      ...article(1, "Migrated article"),
      translations: { en: { title: "Old translated title" } },
    };
    return route.fulfill({ json: result([original], 1, 24) });
  });
  const response = await page.request.get("/blog", { maxRedirects: 0 });
  expect(response.status()).toBe(308);
  expect(response.headers().location).toBe("/single");
  await page.goto(`/blog?keyword=${keyword("notes")}&categoryId=1&page=2&source=old-link`);
  await expect(
    latest(page).getByRole("link", { name: "Migrated article", exact: true })
  ).toBeVisible();
  const url = new URL(page.url());
  expect(url.pathname).toBe("/single");
  expect(url.searchParams.get("q")).toBe(keyword("notes"));
  expect(url.searchParams.get("category")).toBe("1");
  expect(url.searchParams.get("page")).toBe("2");
  expect(url.searchParams.get("source")).toBe("old-link");
  expect(parameters?.get("keyword")).toBe(keyword("notes"));
  expect(parameters?.get("categoryId")).toBe("1");
  expect(parameters?.get("page")).toBe("1");
});

test("journal bookmarks save, remove and restore state on reload", async ({ page }) => {
  await signIn(page);
  let saved = false;
  const methods: string[] = [];
  await page.route(endpoint, (route) =>
    route.fulfill({ json: result([article(1, "Reading article", saved)]) })
  );
  await page.route("**/api/v1/user/library/reading-list/1", (route) => {
    const method = route.request().method();
    if (method === "GET") return route.fulfill({ json: envelope(saved) });
    methods.push(method);
    saved = method === "PUT";
    return route.fulfill({ json: envelope(null) });
  });
  await page.goto(`/single?q=${keyword("reading")}`);
  const card = latest(page).getByRole("article", { name: "Reading article", exact: true });
  const actions = card.getByRole("button", { name: "More article actions", exact: true });
  const save = page.getByRole("menuitem", { name: "Save for later", exact: true });
  const remove = page.getByRole("menuitem", { name: "Remove from reading list", exact: true });
  await actions.press("Enter");
  await expect(save).toBeEnabled();
  await save.press("Enter");
  await expect.poll(() => methods).toEqual(["PUT"]);
  await expect(page).toHaveURL(new RegExp(`/single\\?q=${keyword("reading")}$`));
  await page.reload();
  await actions.press("Enter");
  await expect(remove).toBeEnabled();
  await remove.click();
  await expect.poll(() => methods).toEqual(["PUT", "DELETE"]);
  await actions.press("Enter");
  await expect(save).toBeEnabled();
  expect(methods).toEqual(["PUT", "DELETE"]);
});

test("guest journal bookmarks prompt login without nested controls or mobile overflow", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route(endpoint, (route) =>
    route.fulfill({ json: result([article(1, "Mobile reading article")]) })
  );
  let writes = 0;
  await page.route("**/api/v1/user/library/reading-list/**", (route) => {
    writes += 1;
    return route.fulfill({ json: envelope(null) });
  });
  await page.goto(`/single?q=${keyword("reading")}`);
  const card = latest(page).getByRole("article", { name: "Mobile reading article", exact: true });
  await expect(card).toBeVisible();
  expect(await card.locator("a button").count()).toBe(0);
  await card.screenshot({ path: info.outputPath("journal-mobile.png") });
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(
    false
  );
  await card.getByRole("button", { name: "More article actions", exact: true }).press("Enter");
  await page.getByRole("menuitem", { name: "Save for later", exact: true }).press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(writes).toBe(0);
});

test("journal saves block duplicate writes and allow retry after failure", async ({ page }) => {
  await signIn(page);
  const release = Promise.withResolvers<void>();
  let writes = 0;
  let saved = false;
  await page.route(endpoint, (route) =>
    route.fulfill({ json: result([article(1, "Retry article", saved)]) })
  );
  await page.route("**/api/v1/user/library/reading-list/1", async (route) => {
    if (route.request().method() === "GET") return route.fulfill({ json: envelope(saved) });
    writes += 1;
    if (writes === 1) {
      await release.promise;
      return route.fulfill({ status: 503, json: { message: "Unavailable" } });
    }
    saved = true;
    return route.fulfill({ json: envelope(null) });
  });
  try {
    await page.goto(`/single?q=${keyword("retry")}`);
    const actions = latest(page).getByRole("button", { name: "More article actions", exact: true });
    const save = page.getByRole("menuitem", { name: "Save for later", exact: true });
    await actions.click();
    await expect(save).toBeEnabled();
    await save.click();
    await expect.poll(() => writes).toBe(1);
    await actions.click();
    await expect(save).toBeDisabled();
    await save.press("Enter");
    expect(writes).toBe(1);
    release.resolve();
    await expect(save).toBeEnabled();
    await save.press("Enter");
    await expect.poll(() => writes).toBe(2);
    await actions.click();
    await expect(
      page.getByRole("menuitem", { name: "Remove from reading list", exact: true })
    ).toBeEnabled();
  } finally {
    release.resolve();
  }
});

test("search immediately hides stale cards through debounce and delayed results", async ({
  page,
}) => {
  const release = Promise.withResolvers<void>();
  await page.route(endpoint, async (route) => {
    const query = new URL(route.request().url()).searchParams.get("keyword");
    if (query === keyword("beta")) await release.promise;
    return route.fulfill({
      json: result([
        article(
          query === keyword("beta") ? 2 : 1,
          `${query?.slice(journalFallbackPrefix.length)} article`
        ),
      ]),
    });
  });
  try {
    await page.goto(`/single?q=${keyword("alpha")}`);
    await expect(
      latest(page).getByRole("link", { name: "alpha article", exact: true })
    ).toBeVisible();
    await page
      .getByRole("searchbox", { name: "Search articles", exact: true })
      .fill(keyword("beta"));
    expect(await page.getByRole("link", { name: "alpha article", exact: true }).count()).toBe(0);
    await expect(page.getByRole("status", { name: "Loading stories", exact: true })).toBeVisible();
    await expect(page.getByText("No published stories yet", { exact: true })).toHaveCount(0);
    release.resolve();
    await expect(
      latest(page).getByRole("link", { name: "beta article", exact: true })
    ).toBeVisible();
    await expect(page.getByRole("searchbox", { name: "Search articles", exact: true })).toHaveValue(
      keyword("beta")
    );
  } finally {
    release.resolve();
  }
});

test("a delayed topic change displays loading rather than empty results", async ({ page }) => {
  const release = Promise.withResolvers<void>();
  await page.route(endpoint, async (route) => {
    const category = new URL(route.request().url()).searchParams.get("categoryId");
    if (category) await release.promise;
    return route.fulfill({
      json: result([article(category ? 2 : 1, category ? "Systems article" : "Original article")]),
    });
  });
  try {
    await page.goto(`/single?q=${keyword("reading")}`);
    await expect(
      latest(page).getByRole("link", { name: "Original article", exact: true })
    ).toBeVisible();
    await page.getByRole("button", { name: /Filter articles by topic/ }).press("Enter");
    await page.getByRole("option", { name: /Systems/ }).press("Enter");
    await expect(page.getByRole("status", { name: "Loading stories", exact: true })).toBeVisible();
    await expect(page.getByText("No published stories yet", { exact: true })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Original article", exact: true })).toHaveCount(0);
    release.resolve();
    await expect(page.getByRole("link", { name: "Systems article", exact: true })).toBeVisible();
    expect(new URL(page.url()).searchParams.get("category")).toBe("1");
  } finally {
    release.resolve();
  }
});

test("returning to an earlier URL restores its input rather than a stale search draft", async ({
  page,
}) => {
  await page.route(endpoint, (route) => {
    const query = new URL(route.request().url()).searchParams.get("keyword");
    return route.fulfill({
      json: result([article(1, `${query?.slice(journalFallbackPrefix.length)} article`)]),
    });
  });
  await page.goto(`/single?q=${keyword("alpha")}`);
  const input = page.getByRole("searchbox", { name: "Search articles", exact: true });
  await expect(
    latest(page).getByRole("link", { name: "alpha article", exact: true })
  ).toBeVisible();
  await input.fill(keyword("beta"));
  await expect(latest(page).getByRole("link", { name: "beta article", exact: true })).toBeVisible();
  await page.evaluate(
    (url) => window.history.pushState(null, "", url),
    `/single?q=${keyword("alpha")}`
  );
  await expect(input).toHaveValue(keyword("alpha"));
  await expect(
    latest(page).getByRole("link", { name: "alpha article", exact: true })
  ).toBeVisible();
});

test("a failed later journal page offers Previous without discarding the search", async ({
  page,
}) => {
  await page.route(endpoint, (route) => {
    const pageIndex = new URL(route.request().url()).searchParams.get("page");
    return pageIndex === "1"
      ? route.fulfill({ status: 503, json: { message: "Unavailable" } })
      : route.fulfill({ json: result([article(1, "First page article")], 0, 12) });
  });
  await page.goto(`/single?q=${keyword("reading")}&page=2`);
  await expect(page.getByText("Latest stories could not be loaded", { exact: true })).toBeVisible();
  await latest(page).getByRole("button", { name: "Previous", exact: true }).press("Enter");
  await expect(
    latest(page).getByRole("link", { name: "First page article", exact: true })
  ).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/single\\?q=${keyword("reading")}$`));
});

test("the lead bookmark persists separately from navigation and compact results", async ({
  page,
}) => {
  await signIn(page);
  let saved = false;
  const writes: string[] = [];
  await page.route("**/api/v1/user/library/reading-list/*", (route) => {
    const method = route.request().method();
    if (method === "GET")
      return route.fulfill({ json: envelope(saved && route.request().url().endsWith("/1")) });
    writes.push(method);
    saved = method === "PUT";
    return route.fulfill({ json: envelope(null) });
  });
  await page.goto("/single");
  const lead = page.getByTestId("journal-lead-story").first();
  const save = lead.getByRole("button", { name: "Save for later" });
  const remove = lead.getByRole("button", { name: "Remove from reading list" });
  await expect(page.getByRole("button", { name: "Open account menu" })).toBeVisible();
  await expect(save).toBeEnabled();
  await save.click();
  await expect(remove).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(remove).toBeEnabled();
  await remove.press("Enter");
  await expect(save).toHaveAttribute("aria-pressed", "false");
  expect(writes).toEqual(["PUT", "DELETE"]);
  await expect(page).toHaveURL(/\/single$/);
  await page.goto("/single?category=1");
  await expect(page.getByTestId("journal-latest-list")).toBeVisible();
  await expect(page.getByTestId("journal-lead-story")).toHaveCount(0);
});
