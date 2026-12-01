import { expect, test } from "@playwright/test";

for (const width of [320, 1440]) {
  test(`opens file previews with mouse and keyboard at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.addInitScript(() => {
      const capture = new MutationObserver(() => {
        const heading = document.querySelector("main h1");
        if (!heading) return;
        Object.assign(window, { explorerServerHeading: heading });
        capture.disconnect();
      });
      capture.observe(document, { childList: true, subtree: true });
    });
    const hydrationErrors: string[] = [];
    page.on("pageerror", (error) => {
      if (/hydrat|#418|#422|#423|#425/i.test(error.message)) hydrationErrors.push(error.message);
    });

    await page.goto("/explorer");
    const tree = page.getByRole("treegrid", { name: "Repository File Tree" });
    await tree.getByText("00-project-rules.md", { exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "docs/00-project-rules.md", exact: true })
    ).toBeVisible();

    const features = tree.getByRole("row", { name: "features", exact: true });
    const blog = tree.getByRole("row", { name: "blog-index.tsx", exact: true });
    await features.press("ArrowLeft");
    await expect(blog).toHaveCount(0);
    await features.press("ArrowRight");
    await blog.press("Space");
    await expect(
      page.getByRole("heading", { name: "features/blog/index/blog-index.tsx", exact: true })
    ).toBeVisible();

    expect(
      await page.evaluate(
        () => Reflect.get(window, "explorerServerHeading") === document.querySelector("main h1")
      )
    ).toBe(true);
    expect(hydrationErrors).toEqual([]);
  });
}
