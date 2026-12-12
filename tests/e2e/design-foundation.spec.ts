import { designArticle as article } from "./fixtures/articles";
import { expect, test } from "@playwright/test";
import type { GitHubActivityResponse } from "@/lib/features/github";

const repository = { nameWithOwner: "LeeWio/odyssey", url: "https://github.com/LeeWio/odyssey" };
const githubActivity: GitHubActivityResponse = {
  month: "2026-12",
  periodLabel: "December 2026",
  actor: "wei.li",
  login: "LeeWio",
  profileUrl: "https://github.com/LeeWio",
  commitRepositories: [{ ...repository, count: 12 }],
  latestMergedPullRequest: {
    title: "Refine the home page",
    description: "Update the home page layout.",
    repositoryNameWithOwner: repository.nameWithOwner,
    url: `${repository.url}/pull/235`,
    mergedAt: "2026-12-01T13:55:55Z",
    additions: 80,
    deletions: 901,
    commentCount: 1,
  },
  issueRepositories: [{ ...repository, count: 2 }],
  reviewRepositories: [{ ...repository, count: 3 }],
  totalCommits: 12,
  totalIssues: 2,
  openIssues: 1,
  closedIssues: 1,
  totalReviews: 3,
  latestReviewAt: "2026-12-02T12:00:00Z",
  fetchedAt: "2026-12-03T12:00:00Z",
  available: true,
};

test.use({ locale: "en-US" });

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/api/v1/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/v1/public/github/activity") {
      return route.fulfill({ json: { code: 200, message: "OK", data: githubActivity } });
    }
    if (!path.includes("/public/blog/posts") && path !== "/api/v1/public/moments") {
      return route.fulfill({ status: 503, json: { message: "Unmocked API request" } });
    }
    const data = path.endsWith("/design-foundation")
      ? article
      : path.endsWith("/related")
        ? []
        : {
            list: path.endsWith("/featured") ? [article] : [],
            page: 0,
            size: 6,
            total: 0,
            totalPages: 0,
          };
    return route.fulfill({ json: { code: 200, message: "OK", data } });
  });
});

for (const viewport of [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
]) {
  test(`dashboard shares the page container at ${viewport.width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize(viewport);
    await page.goto("/dashboard");
    await expect(page.getByRole("heading", { name: "Admin overview", exact: true })).toBeVisible();
    await expect(page.locator("main")).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true
    );
    const header = page.getByRole("heading", { name: "Admin overview", exact: true });
    expect((await header.boundingBox())!.width).toBeLessThanOrEqual(viewport.width);
    const container = header.locator("../../..");
    await expect(container).toHaveCSS("max-width", "none");
    expect((await container.boundingBox())!.width).toBe(viewport.width);
    await page.screenshot({ path: testInfo.outputPath("dashboard.png") });
  });

  test(`home shares section boundaries at ${viewport.width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize(viewport);
    await page.goto("/");
    await expect(page.locator("#writing-title")).toBeVisible();
    await expect(page.locator("#gallery-showcase-title")).toHaveCount(0);
    const sections = page.locator(
      'section[aria-labelledby="explore-odyssey"], #lately, #writing, #footprints-showcase > :has(> header), #guestbook, #faq'
    );
    await expect(sections).toHaveCount(6);
    const boundaries = await sections.evaluateAll((elements) =>
      elements.map((element) => {
        const rect = element.getBoundingClientRect();
        const style = getComputedStyle(element);
        return { left: rect.left, width: rect.width, padding: style.paddingInlineStart };
      })
    );
    for (const boundary of boundaries) expect(boundary).toEqual(boundaries[0]);
    for (const boundary of boundaries) {
      expect(boundary.left).toBe(0);
      expect(boundary.width).toBe(viewport.width);
    }
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("#main-content")).toBeFocused();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true
    );
    await page.screenshot({ path: testInfo.outputPath("home.png") });
    await page.locator("#writing").scrollIntoViewIfNeeded();
    await page.screenshot({ path: testInfo.outputPath("writing.png") });

    const lately = page.getByRole("region", { name: "What I've been up to" });
    await expect(lately.getByText("A few updates and everyday notes.")).toBeVisible();
    await expect(lately.getByText("On repeat", { exact: true })).toBeVisible();
    await expect(lately.getByRole("heading", { name: "A space for later" })).toBeVisible();
    await expect(lately.locator("[data-slot=empty-state]")).toHaveCSS("text-align", "center");
    await expect(lately.getByRole("button")).toHaveCount(0);
    const activity = lately.getByRole("region", { name: "What's Being Built" });
    await activity.scrollIntoViewIfNeeded();
    await expect(activity.getByRole("heading", { name: "December 2026" })).toBeVisible();
    const entries = activity.getByRole("listitem");
    await expect(entries).toHaveCount(4);
    await expect(entries.nth(0)).toContainText("12 commits");
    await expect(
      entries.nth(0).getByRole("link", { name: repository.nameWithOwner })
    ).toHaveAttribute("href", repository.url);
    const mergedPullRequest = entries.nth(1).getByRole("link", { name: "Refine the home page" });
    await expect(mergedPullRequest).toHaveAttribute("href", `${repository.url}/pull/235`);
    await entries.nth(0).getByRole("link", { name: repository.nameWithOwner }).focus();
    await page.keyboard.press("Tab");
    await expect(mergedPullRequest).toBeFocused();
    await expect(entries.nth(2)).toContainText("Opened 2 issues");
    await expect(entries.nth(3)).toContainText("Reviewed 3 pull requests");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true
    );
    await lately.screenshot({ path: testInfo.outputPath("lately.png") });
  });

  test(`reading supports every theme at ${viewport.width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize(viewport);
    await page.goto("/single/design-foundation");
    const reader = page.locator("[data-article-body]");
    await expect(reader.locator(":scope > p")).toHaveCount(12);
    await expect(reader.getByRole("heading", { name: "Reading rhythm" })).toBeVisible();
    expect((await reader.boundingBox())!.width).toBeLessThanOrEqual(768);
    const shell = (await page.locator("[data-reading-content]").boundingBox())!;
    expect(shell.x).toBeGreaterThanOrEqual(0);
    expect(shell.x + shell.width).toBeLessThanOrEqual(viewport.width);

    for (const variant of ["mouve", "glass", "brutalism"]) {
      for (const mode of ["light", "dark"]) {
        await page.evaluate(
          ({ variant, mode }) => {
            const root = document.documentElement;
            const themeName = `${variant}-${mode}`;
            root.dataset.theme = themeName;
            for (const className of [
              "mouve-light",
              "mouve-dark",
              "glass-light",
              "glass-dark",
              "brutalism-light",
              "brutalism-dark",
            ]) {
              root.classList.remove(className);
            }
            root.classList.add(themeName);
            root.classList.toggle("dark", mode === "dark");
            root.classList.toggle("light", mode === "light");
          },
          { variant, mode }
        );
        await expect(reader).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
          true
        );
        await page.screenshot({ path: testInfo.outputPath(`reading-${variant}-${mode}.png`) });
      }
    }
  });
}
