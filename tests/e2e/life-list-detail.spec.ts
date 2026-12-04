import { expect, test } from "@playwright/test";
import { lifeListFixture } from "./fixtures/life-list";

test.use({ locale: "en-US" });

test("retries a temporarily unavailable wish in place", async ({ page }) => {
  const number = 79991;
  let attempts = 0;
  await page.route(`**/api/v1/public/life-list/${number}`, (route) => {
    attempts++;
    if (attempts === 1) return route.fulfill({ status: 503, json: { message: "Unavailable" } });
    const [wish] = lifeListFixture(new URLSearchParams()).list;
    return route.fulfill({ json: { code: 200, message: "OK", data: { ...wish, number } } });
  });
  await page.goto(`/life-list/${number}`);
  await expect(page.getByText("This wish could not be loaded.")).toBeVisible();
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("heading", { name: "Plant a garden" })).toBeVisible();
  expect(attempts).toBe(2);
});

test("offers a way back for a missing wish", async ({ page }) => {
  await page.route("**/api/v1/public/life-list/79992", (route) =>
    route.fulfill({ status: 404, json: { message: "Not found" } })
  );
  await page.goto("/life-list/79992");
  await expect(page.getByText("This wish is private, archived, or no longer here.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Try again" })).toHaveCount(0);
  const back = page.getByRole("link", { name: "Back to the list" });
  await back.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/life-list$/);
});
