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

for (const locale of ["en", "zh"] as const) {
  test(`reads training measurements with the keyboard in ${locale}`, async ({
    page,
    context,
    baseURL,
  }) => {
    const chinese = locale === "zh";
    await context.addCookies([{ name: "odyssey_locale", value: locale, url: baseURL! }]);
    await page.route("**/api/v1/public/fitness-journal", (route) =>
      route.fulfill({
        json: {
          code: 200,
          message: "OK",
          data: {
            workouts: [],
            measurements: [
              { date: "2020-01-01", weight: 70 },
              { date: "2020-02-02", weight: 71.5, bodyFat: 19 },
            ],
          },
        },
      })
    );
    await page.goto("/");
    await page.locator("#training-journal").scrollIntoViewIfNeeded();
    const chart = page.locator("#fitness-trends");
    await expect(
      chart.getByText(chinese ? "这个时间范围内还没有记录。" : fitness.trend.rangeEmpty)
    ).toBeVisible();
    const slider = chart.getByRole("slider");
    await expect(slider).toHaveCount(0);
    await chart.getByText(chinese ? "全部" : "All", { exact: true }).click();
    await expect(slider).toHaveAccessibleName(chinese ? "体重趋势（kg）" : "Weight Trend (kg)");
    await expect(slider).toHaveAccessibleDescription(chinese ? /左右方向键/ : /arrow keys/);
    await slider.focus();
    await slider.press("ArrowRight");
    await expect(slider).toHaveAttribute(
      "aria-valuetext",
      chinese ? /2020.*2.*2.*71\.5 kg.*\+1\.5 kg/ : /Feb 2, 2020, 71\.5 kg, \+1\.5 kg/
    );
    await slider.press("Home");
    await expect(slider).toHaveAttribute(
      "aria-valuetext",
      chinese ? /2020.*1.*1.*70 kg$/ : "Jan 1, 2020, 70 kg"
    );
    await expect(chart.getByText("70 kg", { exact: true })).toBeVisible();
    await slider.press("End");
    await expect(slider).toHaveValue("1");
    const section = page.locator("#training-journal");
    await section
      .getByRole("button", { name: chinese ? "体脂率" : "Body Fat", exact: true })
      .click();
    await expect(slider).toHaveAttribute("max", "0");
    await expect(slider).toHaveAttribute("aria-valuetext", /19%$/);
  });
}
