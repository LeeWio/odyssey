import { expect, test } from "@playwright/test";
import messages from "../../messages/home/en.json";

const fitness = messages.Home.fitness;
test.use({
  locale: "en-US",
  viewport: { width: 390, height: 844 },
  contextOptions: { reducedMotion: "reduce" },
});

test("loads the training journal on approach and allows retry in place", async ({ page }) => {
  let requests = 0;
  await page.route("**/api/v1/public/fitness-journal", (route) => {
    requests++;
    return requests === 1
      ? route.fulfill({ status: 503, json: { message: "Unavailable" } })
      : route.fulfill({
          json: { code: 200, message: "OK", data: { measurements: [], workouts: [] } },
        });
  });

  await page.goto("/");
  const section = page.getByRole("region", { name: fitness.title });
  await expect(section.getByRole("heading", { name: fitness.title })).toBeAttached();
  await expect(page.getByRole("contentinfo")).toHaveAttribute("data-hydrated", "true");
  expect(await section.evaluate((node) => node.getBoundingClientRect().top)).toBeGreaterThan(
    844 + 400
  );
  expect(requests).toBe(0);

  await section.scrollIntoViewIfNeeded();
  await expect(section.getByRole("alert")).toContainText(fitness.loadError);
  await section.getByRole("button", { name: fitness.retry }).click();
  await expect(section.getByText(fitness.weekly.todayStatus, { exact: true })).toBeVisible();
  expect(requests).toBe(2);
});
