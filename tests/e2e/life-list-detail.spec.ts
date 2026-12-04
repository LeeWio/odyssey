import { expect, test } from "@playwright/test";
import { lifeListFixture } from "./fixtures/life-list";

test.use({ locale: "en-US", timezoneId: "Asia/Shanghai" });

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

test("keeps a server-rendered wish current after editing and preserves failed notes", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2026-12-31T16:30:00Z"));
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() =>
    localStorage.setItem(
      "odyssey_auth",
      JSON.stringify({
        accessToken: "test",
        username: "editor",
        roles: ["ROLE_ADMIN"],
        isAuthenticated: true,
        permissions: [],
      })
    )
  );
  const wish = structuredClone(lifeListFixture(new URLSearchParams()).list[0]);
  const envelope = (data: unknown) => ({ code: 200, message: "OK", data });
  let reads = 0;
  await page.route("**/api/v1/public/life-list/1", (route) => {
    reads++;
    return route.fulfill({ json: envelope(wish) });
  });
  await page.route("**/api/v1/admin/life-list/items/1/status", (route) => {
    expect(route.request().method()).toBe("PATCH");
    const { completedAt } = route.request().postDataJSON();
    wish.completedAt = completedAt;
    wish.status = "completed";
    return route.fulfill({ json: envelope(wish) });
  });
  let saves = 0;
  await page.route("**/api/v1/admin/life-list/items/1/memories", (route) => {
    if (++saves === 1) return route.fulfill({ status: 503, json: { message: "Unavailable" } });
    const memory = {
      ...route.request().postDataJSON(),
      id: 50,
      itemId: 1,
      createdAt: null,
      updatedAt: null,
    };
    expect(memory.visibility).toBe("public");
    wish.memories.push(memory);
    return route.fulfill({ json: envelope(memory) });
  });
  await page.goto("/life-list/1");
  await expect.poll(() => reads).toBe(1);
  const complete = page.getByRole("button", { name: "Mark complete" });
  await complete.click();
  await expect(complete).toHaveCount(0);
  expect(wish.completedAt).toBe("2027-01-01");
  const note = page.getByLabel("What happened");
  await note.fill("The garden bloomed.");
  await page.getByLabel("Visibility").selectOption("public");
  const save = page.getByRole("button", { name: "Save", exact: true });
  await save.click();
  await expect.poll(() => saves).toBe(1);
  await expect(note).toHaveValue("The garden bloomed.");
  await save.click();
  await expect(page.getByText("The garden bloomed.", { exact: true })).toBeVisible();
  await expect(note).toHaveCount(0);
  await page.getByRole("button", { name: "Leave a note" }).click();
  await expect(note).toHaveValue("");
  expect(errors).toEqual([]);
});
