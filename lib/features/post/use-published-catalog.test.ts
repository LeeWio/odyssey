import { act, createElement, useLayoutEffect } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const { initiate, dispatch } = vi.hoisted(() => ({ initiate: vi.fn(), dispatch: vi.fn() }));
vi.mock("@/lib/hooks", () => ({ useAppDispatch: () => dispatch }));
vi.mock("./post-api", () => ({
  postApi: { endpoints: { getPublicPostDigests: { initiate } } },
}));
import { usePublishedCatalog } from "./use-published-catalog";

let root: ReturnType<typeof createRoot>;
let catalog: ReturnType<typeof usePublishedCatalog>;
function Harness() {
  const current = usePublishedCatalog();
  useLayoutEffect(() => {
    catalog = current;
  });
  return null;
}
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
  initiate.mockClear();
  dispatch.mockReset();
});
afterEach(async () => {
  await act(async () => root.unmount());
  vi.unstubAllGlobals();
});

it("retries a failed page and publishes the complete ordered catalog", async () => {
  const first = { unwrap: async () => ({ totalPages: 2, list: [{ id: 1 }] }) };
  dispatch.mockReturnValueOnce(first).mockReturnValueOnce({
    unwrap: async () => {
      throw new Error("Unavailable");
    },
  });
  await act(async () => root.render(createElement(Harness)));
  expect(catalog.isError).toBe(true);
  expect(catalog.posts).toEqual([]);

  dispatch.mockReturnValueOnce(first).mockReturnValueOnce({
    unwrap: async () => ({ totalPages: 2, list: [{ id: 2 }] }),
  });
  await act(async () => catalog.retry());
  expect(catalog.isLoading).toBe(false);
  expect(catalog.isError).toBe(false);
  expect(catalog.posts.map(({ id }) => id)).toEqual([1, 2]);
  expect(initiate.mock.calls).toEqual(
    [0, 1, 0, 1].map((page) => [{ page, size: 100 }, { subscribe: false }])
  );
});

it("stops requesting more pages when the directory closes", async () => {
  const first = Promise.withResolvers<unknown>();
  dispatch.mockReturnValueOnce({ unwrap: () => first.promise });
  await act(async () => root.render(createElement(Harness)));
  await act(async () => root.render(null));
  await act(async () => first.resolve({ totalPages: 20, list: [] }));
  expect(initiate).toHaveBeenCalledTimes(1);
});
