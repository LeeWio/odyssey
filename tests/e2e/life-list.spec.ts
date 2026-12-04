import { expect, test } from "@playwright/test";
import { lifeListFixture } from "./fixtures/life-list";

const catalogRequests = /\/api\/v1\/public\/life-list\?/;

test.use({ locale: "en-US" });

test("keeps empty and populated categories matched to the selected filter @smoke", async ({
  page,
}) => {
  const travel = Promise.withResolvers<void>();
  await page.route(catalogRequests, async (route) => {
    if (new URL(route.request().url()).searchParams.get("category") === "travel") {
      await travel.promise;
    }
    await route.continue();
  });

  await page.goto("/life-list");
  const garden = page.getByRole("link", { name: /Plant a garden/ });
  const pottery = page.getByRole("link", { name: /Learn pottery/ });
  const empty = page.getByText("Nothing matches these filters.");

  try {
    await expect(garden).toBeVisible();
    await expect(pottery).toBeVisible();
    await page.getByRole("button", { name: "Daily life", exact: true }).click();
    await expect(garden).toBeVisible();
    await expect(pottery).toHaveCount(0);
    await page.getByRole("button", { name: "Travel", exact: true }).click();
    await expect(page.locator('[aria-busy="true"]')).toBeVisible();
    await expect(garden).toHaveCount(0);
    await expect(empty).toHaveCount(0);

    travel.resolve();
    await expect(empty).toBeVisible();
    await page.getByRole("button", { name: "All", exact: true }).click();
    await expect(garden).toBeVisible();
    await expect(pottery).toBeVisible();

    await page.getByRole("button", { name: "Travel", exact: true }).click();
    await expect(empty).toBeVisible();
    await page.getByRole("button", { name: "Daily life", exact: true }).click();
    await expect(garden).toBeVisible();
    await expect(empty).toHaveCount(0);
  } finally {
    travel.resolve();
  }
});

test("retries a failed status filter and ignores a late response after clearing it @smoke", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  const inProgress = Promise.withResolvers<void>();
  let failedCompleted = false;
  await page.route(catalogRequests, async (route) => {
    const status = new URL(route.request().url()).searchParams.get("status");
    if (status === "completed" && !failedCompleted) {
      failedCompleted = true;
      await route.fulfill({ status: 503, json: { code: 503, message: "Unavailable", data: null } });
      return;
    }
    if (status === "in_progress") await inProgress.promise;
    await route.continue();
  });

  await page.goto("/life-list");
  const garden = page.getByRole("link", { name: /Plant a garden/ });
  const pottery = page.getByRole("link", { name: /Learn pottery/ });
  const anyStatus = page.getByRole("button", { name: "Any status", exact: true });
  const error = page.getByText("The list could not be loaded.");

  try {
    await page.getByRole("button", { name: "Planned", exact: true }).click();
    await expect(garden).toBeVisible();
    await expect(pottery).toHaveCount(0);
    const completed = page.getByRole("button", { name: "Completed", exact: true });
    await completed.click();
    await expect(error).toBeVisible();
    await expect(garden).toHaveCount(0);
    await expect(completed).toHaveAttribute("aria-pressed", "true");

    await page.getByRole("button", { name: "Try again", exact: true }).click();
    await expect(pottery).toBeVisible();
    await expect(error).toHaveCount(0);

    await page.getByRole("button", { name: "In progress", exact: true }).click();
    await expect(page.locator('[aria-busy="true"]')).toBeVisible();
    await expect(pottery).toHaveCount(0);
    await anyStatus.click();
    await expect(garden).toBeVisible();
    const lateResponse = page.waitForResponse((response) =>
      response.url().includes("status=in_progress")
    );
    inProgress.resolve();
    await lateResponse;
    await expect(anyStatus).toHaveAttribute("aria-pressed", "true");
    await expect(garden).toBeVisible();
    await expect(pottery).toBeVisible();
    await expect(page.getByText("Nothing matches these filters.")).toHaveCount(0);
  } finally {
    inProgress.resolve();
  }
});

test("pages through filtered wishes and resets the page when the filter changes", async ({
  page,
}) => {
  let failed = false;
  await page.route(catalogRequests, async (route) => {
    const params = new URL(route.request().url()).searchParams;
    if (params.get("status") !== "planned") return route.continue();
    expect(params.get("size")).toBe("20");
    const second = params.get("page") === "1";
    if (second && !failed) {
      failed = true;
      return route.fulfill({ status: 503, json: { message: "Unavailable" } });
    }
    const data = lifeListFixture(params);
    const count = second ? 1 : 20;
    data.list = Array.from({ length: count }, (_, index) => {
      const number = (second ? 20 : 0) + index + 1;
      return { ...data.list[0], number, id: number, title: `Wish ${number}` };
    });
    return route.fulfill({
      json: {
        code: 200,
        message: "OK",
        data: {
          ...data,
          page: second ? 2 : 1,
          size: 20,
          total: 21,
          totalPages: 2,
        },
      },
    });
  });
  await page.goto("/life-list");
  await page.getByRole("button", { name: "Planned", exact: true }).click();
  const pager = page.getByRole("navigation", { name: "Wish list pages" });
  await expect(pager.getByRole("button", { name: "Previous" })).toBeDisabled();
  await pager.getByRole("button", { name: "Next" }).click();
  await expect(page.getByText("The list could not be loaded.")).toBeVisible();
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("link", { name: /Wish 21/ })).toBeVisible();
  await expect(pager.getByRole("button", { name: "Next" })).toBeDisabled();
  await pager.getByRole("button", { name: "Previous" }).click();
  await expect(page.getByRole("link", { name: /Wish 20/ })).toBeVisible();
  await pager.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Any status" }).click();
  await expect(page.getByRole("link", { name: /Learn pottery/ })).toBeVisible();
  await expect(pager).toHaveCount(0);
});
