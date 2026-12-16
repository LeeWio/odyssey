import { expect, test, type APIRequestContext } from "@playwright/test";

import { githubActivity } from "./fixtures/github";

test.use({ locale: "zh-CN" });

const activityUrl = "**/api/v1/public/github/activity*";

async function failServerOverview(request: APIRequestContext) {
  const result = await request.post("http://127.0.0.1:3181/__test/fail-next-overview");
  expect(result.ok()).toBe(true);
}

test.beforeEach(async ({ page }) => {
  await page.route(activityUrl, (route) => {
    const month = new URL(route.request().url()).searchParams.get("month");
    const data = month
      ? {
          ...githubActivity,
          month,
          contributionDays: [],
          latestMergedPullRequest: null,
          commitRepositories: [],
          issueRepositories: [],
          reviewRepositories: [],
          totalCommits: 0,
          totalIssues: 0,
          totalReviews: 0,
        }
      : githubActivity;
    return route.fulfill({ json: { code: 200, message: "OK", data } });
  });
});

test("keeps the timeline when the calendar is missing", async ({ page, request }) => {
  await failServerOverview(request);
  await page.route(activityUrl, (route) =>
    route.fulfill({
      json: { code: 200, message: "OK", data: { ...githubActivity, contributionDays: undefined } },
    })
  );
  await page.goto("/#github-activity-title");
  await expect(page.getByRole("link", { name: "Refine the home page" })).toBeVisible();
  await expect(page.getByRole("region", { name: "GitHub 贡献" })).toHaveCount(0);
});

test("shows the unavailable state without invented contributions", async ({ page, request }) => {
  await failServerOverview(request);
  await page.route(activityUrl, (route) => route.fulfill({ status: 503 }));
  await page.goto("/#github-activity-title");
  await expect(page.getByText("GitHub 动态暂时不可用", { exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "GitHub 贡献" })).toHaveCount(0);
});

test("the contribution calendar responds to themes and rotates", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.locator("#github-activity-title").scrollIntoViewIfNeeded();
  const card = page.getByRole("region", { name: "GitHub 贡献" });
  const plot = card.getByRole("slider");
  const activity = page.getByRole("region", { name: "不止于想" });
  await expect(activity.getByText("让想法落地，让创造发生。")).toBeVisible();
  await expect(card.getByText("近一年 315 次贡献")).toBeVisible();
  await expect(plot).toBeVisible();
  await card.evaluate((node) => node.scrollIntoView({ block: "center", behavior: "instant" }));
  await plot.press("Home");
  await expect(plot).toHaveAttribute("aria-valuenow", "0");
  const tooltip = card.locator('[data-slot="chart-tooltip"]');
  await expect(tooltip).toContainText("贡献次数");
  await plot.press("ArrowRight");
  await plot.press("ArrowDown");
  await expect(plot).toHaveAttribute("aria-valuenow", "8");
  await plot.press("Escape");
  await expect(tooltip).toHaveCount(0);
  await page.mouse.move(0, 0);
  const pixels = () => plot.evaluate((canvas) => (canvas as HTMLCanvasElement).toDataURL());
  for (const variant of ["glass", "mouve", "brutalism"]) {
    const switchTheme = async (mode: string) => {
      await page.evaluate(
        ({ variant, mode }) => {
          const root = document.documentElement;
          root.dataset.theme = variant + "-" + mode;
          root.classList.toggle("light", mode === "light");
          root.classList.toggle("dark", mode === "dark");
        },
        { variant, mode }
      );
    };
    await switchTheme("light");
    const light = await pixels();
    await switchTheme("dark");
    expect((await pixels()) === light).toBe(false);
  }
  const grid = await pixels();
  const streak = card.getByRole("row", { name: /当前连续/ });
  await streak.click();
  await page.mouse.move(0, 0);
  await expect(streak).toHaveAttribute("aria-selected", "true");
  expect((await pixels()) === grid).toBe(false);
  await streak.click();
  await page.mouse.move(0, 0);
  await expect.poll(async () => (await pixels()) === grid).toBe(true);

  const flatHeight = (await plot.boundingBox())!.height;
  await card.getByRole("radio", { name: "Skyline" }).click();
  await expect.poll(async () => (await plot.boundingBox())!.height).toBeGreaterThan(flatHeight);
  const skyline = await pixels();
  const box = (await plot.boundingBox())!;
  await page.mouse.move(box.x + 80, box.y + 30);
  await page.mouse.down();
  await page.mouse.move(box.x + 200, box.y + 30, { steps: 5 });
  await page.mouse.up();
  await page.mouse.move(0, 0);
  expect((await pixels()) === skyline).toBe(false);
  await card.getByRole("radio", { name: "Grid" }).click();
  await expect.poll(async () => (await pixels()) === grid).toBe(true);
});

test.describe("compact calendar", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  test("inspects a date by touch and keeps the controls within the card", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await page.locator("#github-activity-title").scrollIntoViewIfNeeded();
    const card = page.getByRole("region", { name: "GitHub 贡献" });
    await expect(card.getByText("近半年 153 次贡献")).toBeVisible();
    const plot = card.getByRole("slider");
    await plot.tap({ position: { x: 35, y: 10 } });
    await expect(plot).toHaveAttribute("aria-valuenow", "0");
    await expect(card.locator('[data-slot="chart-tooltip"]')).toBeVisible();
    await expect(page.getByRole("heading", { name: "2026年6月" })).toBeVisible();
    await expect(page.getByText("这个月暂无公开动态")).toBeVisible();
    await page.getByRole("button", { name: "上个月" }).tap();
    await expect(page.getByRole("heading", { name: "2026年5月" })).toBeVisible();
    await expect(card.getByText(/所示半年/)).toBeVisible();
    await page.getByRole("button", { name: "本月" }).tap();
    await expect(card.getByText("近半年 153 次贡献")).toBeVisible();
    const flatHeight = (await plot.boundingBox())!.height;
    await card.getByRole("radio", { name: "Skyline" }).tap();
    await expect.poll(async () => (await plot.boundingBox())!.height).toBeGreaterThan(flatHeight);
    for (const width of [320, 360, 390, 430]) {
      await page.setViewportSize({ width, height: 844 });
      await expect
        .poll(() =>
          card.evaluate((node) => {
            const controls = Array.from(node.querySelectorAll("button, [role='row']"));
            const bounds = node.getBoundingClientRect();
            return (
              controls.every((button) => button.getBoundingClientRect().right <= bounds.right) &&
              new Set(controls.slice(2).map((button) => button.getBoundingClientRect().top))
                .size === 1
            );
          })
        )
        .toBe(true);
    }
  });
});

test("month navigation reuses the year and the cached timeline across calendar and controls", async ({
  page,
}) => {
  const queries: (string | null)[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname.endsWith("/public/github/activity"))
      queries.push(url.searchParams.get("month"));
  });
  await page.goto("/#github-activity-title");
  const section = page.getByRole("region", { name: "不止于想" });
  const plot = section.getByRole("slider");
  const prev = section.getByRole("button", { name: "上个月" });
  const next = section.getByRole("button", { name: "下个月" });
  const today = section.getByRole("button", { name: "本月" });
  await expect(next).toBeDisabled();
  await expect(today).toBeDisabled();
  await prev.click();
  await expect(section.getByRole("heading", { name: "2026年11月" })).toBeVisible();
  await expect(section.getByText("这个月暂无公开动态")).toBeVisible();
  await expect(section.getByRole("listitem")).toHaveCount(0);
  await next.click();
  await expect(section.getByRole("link", { name: "Refine the home page" })).toBeVisible();
  const box = (await plot.boundingBox())!;
  await plot.click({ position: { x: box.width - 106, y: box.height - 12 } });
  await expect(section.getByRole("heading", { name: "2026年11月" })).toBeVisible();
  await plot.press("Home");
  await plot.press("Enter");
  await expect(section.getByRole("heading", { name: "2025年12月" })).toBeVisible();
  await expect(prev).toBeDisabled();
  await expect(section.getByText("这个月暂无公开动态")).toBeVisible();
  await today.click();
  await expect(section.getByRole("link", { name: "Refine the home page" })).toBeVisible();
  expect(queries).toEqual(["2026-11", "2025-12"]);
});

test("a failed historical request can be retried without losing the heatmap", async ({ page }) => {
  await page.route(
    "**/api/v1/public/github/activity?month=2026-11",
    (route) => route.fulfill({ status: 503 }),
    { times: 1 }
  );
  await page.goto("/#github-activity-title");
  const section = page.getByRole("region", { name: "不止于想" });
  await section.getByRole("button", { name: "上个月" }).click();
  await expect(section.getByText("GitHub 动态暂时不可用")).toBeVisible();
  await expect(section.getByRole("slider")).toBeVisible();
  await section.getByRole("button", { name: "重试" }).click();
  await expect(section.getByText("这个月暂无公开动态")).toBeVisible();
});

test("motion reverses a view change and respects live reduced motion without losing state", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/#github-activity-title");
  const section = page.getByRole("region", { name: "不止于想" });
  const card = section.getByRole("region", { name: "GitHub 贡献" });
  const plot = card.getByRole("slider");
  const skyline = card.getByRole("radio", { name: "Skyline" });
  const grid = card.getByRole("radio", { name: "Grid" });
  await expect(plot).toBeVisible();
  await card.evaluate((node) => node.scrollIntoView({ block: "center", behavior: "instant" }));
  await expect(card).toHaveCSS("opacity", "1");
  const height = () => plot.evaluate((node) => node.clientHeight);
  const flatHeight = await height();
  await skyline.click();
  await expect.poll(height).toBeGreaterThan(flatHeight);
  await grid.click();
  await expect.poll(height).toBe(flatHeight);
  await section.getByRole("button", { name: "上个月" }).click();
  await skyline.click();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(height).toBeGreaterThan(flatHeight);
  await expect(skyline).toBeChecked();
  await expect(section.getByRole("heading", { name: "2026年11月" })).toBeVisible();
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await expect(card).not.toBeInViewport();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(card).toHaveCSS("opacity", "0");
  await card.evaluate((node) => node.scrollIntoView({ block: "center", behavior: "instant" }));
  await expect(card).toHaveCSS("opacity", "1");
  await expect(skyline).toBeChecked();
  await expect(section.getByRole("heading", { name: "2026年11月" })).toBeVisible();
});

test("month motion holds timeline height while pending and ignores a late response", async ({
  page,
}) => {
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/v1/public/github/activity?month=2026-11", async (route) => {
    await pending;
    await route.fulfill({
      json: {
        code: 200,
        message: "OK",
        data: { ...githubActivity, month: "2026-11", contributionDays: [] },
      },
    });
  });
  await page.goto("/#github-activity-title");
  const section = page.getByRole("region", { name: "不止于想" });
  const timeline = section.locator("[aria-busy]").filter({ has: page.getByRole("list") });
  await expect(section.getByRole("listitem")).toHaveCount(4);
  const prev = section.getByRole("button", { name: "上个月" });
  await expect(prev).toBeEnabled();
  const before = await timeline.evaluate((node) => node.clientHeight);
  const response = page.waitForResponse("**/api/v1/public/github/activity?month=2026-11");
  try {
    await prev.click();
    const busy = section.locator('[aria-busy="true"]');
    await expect(busy.getByRole("status")).toBeVisible();
    await expect(section.getByRole("link", { name: "Refine the home page" })).toHaveCount(0);
    await expect(busy.locator("[inert]")).toHaveCount(0);
    expect(await busy.evaluate((node) => node.clientHeight)).toBe(before);
    await prev.click();
    await expect(section.getByRole("heading", { name: "2026年10月" })).toBeVisible();
    await expect(section.getByRole("heading", { name: "这个月暂无公开动态" })).toBeVisible();
  } finally {
    release();
  }
  await response;
  await expect(section.locator("[inert]")).toHaveCount(0);
  await expect(section.getByRole("listitem")).toHaveCount(0);
  await expect(section.getByRole("heading", { name: "2026年10月" })).toBeVisible();
  await section.getByRole("button", { name: "本月" }).click();
  await expect(section.getByRole("listitem").last()).toHaveAttribute("data-last", "true");
  await expect(section.getByRole("listitem")).toHaveCount(4);
  await expect.poll(() => timeline.evaluate((node) => node.clientHeight)).toBe(before);
});

test("@smoke streams activity on reload without storage, skeletons or duplicate requests", async ({
  page,
}) => {
  await page.clock.install();
  const requests: string[] = [];
  page.on("request", (request) => {
    if (request.url().endsWith("/public/github/activity")) requests.push(request.url());
  });
  await page.addInitScript(() => {
    new MutationObserver(() => {
      if (document.querySelector('section[aria-labelledby="github-activity-title"] .skeleton')) {
        document.documentElement.dataset.activitySkeleton = "true";
      }
    }).observe(document, { childList: true, subtree: true });
  });
  await page.goto("/#github-activity-title");
  const section = page.getByRole("region", { name: "不止于想" });
  const plot = section.getByRole("slider");
  const pr = section.getByRole("link", { name: "Refine the home page" });
  await expect(plot).toBeVisible();
  await expect(pr).toBeVisible();
  const response = await page.reload({ waitUntil: "domcontentloaded" });
  expect(await response!.text()).toContain('id="github-contributions-title"');
  await expect(plot).toBeVisible();
  await expect(pr).toBeVisible();
  await section.getByRole("radio", { name: "Skyline" }).click();
  await expect.poll(() => plot.evaluate((node) => node.clientHeight)).toBeGreaterThan(200);
  expect(requests).toEqual([]);
  expect(await page.evaluate(() => sessionStorage.getItem("odyssey.github-activity"))).toBeNull();
  await expect(page.locator("html")).not.toHaveAttribute("data-activity-skeleton", "true");

  // The seeded query must still poll and update the timeline without resetting the selected view.
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(activityUrl, async (route) => {
    await pending;
    await route.fulfill({
      json: {
        code: 200,
        message: "OK",
        data: {
          ...githubActivity,
          latestMergedPullRequest: {
            ...githubActivity.latestMergedPullRequest,
            title: "Fresh activity",
          },
        },
      },
    });
  });
  const request = page.waitForRequest(activityUrl);
  try {
    await page.clock.fastForward(3_601_000);
    await request;
    await expect(plot).toBeVisible();
    await expect(pr).toBeVisible();
    expect(requests).toHaveLength(1);
  } finally {
    release();
  }
  await expect(section.getByRole("link", { name: "Fresh activity" })).toBeVisible();
  await expect(section.getByRole("radio", { name: "Skyline" })).toBeChecked();
  await expect(page.locator("html")).not.toHaveAttribute("data-activity-skeleton", "true");
});

test("slow browser recovery still shows a loading state after server failure", async ({
  page,
  request,
}) => {
  await failServerOverview(request);
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(activityUrl, async (route) => {
    await pending;
    await route.fallback();
  });
  await page.goto("/#github-activity-title", { waitUntil: "domcontentloaded" });
  const section = page.getByRole("region", { name: "不止于想" });
  try {
    await expect(section.getByRole("status").locator(".skeleton").first()).toBeVisible();
  } finally {
    release();
  }
  await expect(section.getByRole("slider")).toBeVisible();
  await expect(section.locator(".skeleton")).toHaveCount(0);
});
