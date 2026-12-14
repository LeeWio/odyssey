import { describe, expect, it } from "vitest";
import { PostDigestResponseSchema } from "@/lib/features/post";
import { illustratedPosts } from "./writing-artwork";

function post(slug: string | null, id: number) {
  return PostDigestResponseSchema.parse({
    id,
    title: `Essay ${id}`,
    slug: `essay-${id}`,
    category: slug ? { id, slug, name: slug, createdAt: "2026-01-01" } : null,
    views: 0,
    likesCount: 0,
  });
}

describe("illustratedPosts", () => {
  it("keeps the featured order and caps results at three even when the API overreturns", () => {
    const posts = ["design-systems", "product-engineering", "backend", "notes"].map(post);
    const picks = illustratedPosts(posts);
    expect(picks.map((pick) => pick.post)).toEqual(posts.slice(0, 3));
    expect(picks.map((pick) => pick.artwork)).toEqual(["design", "product", "engineering"]);
  });

  it("reserves matched illustrations before filling unknown and repeated topics", () => {
    const posts = [null, "product", "product"].map(post);
    expect(illustratedPosts(posts).map((pick) => pick.artwork)).toEqual([
      "engineering",
      "product",
      "design",
    ]);
  });

  it("does not pad a short feed", () => {
    expect(illustratedPosts([])).toEqual([]);
    expect(illustratedPosts([post("backend", 1)])).toHaveLength(1);
    expect(illustratedPosts([null, null].map(post)).map((pick) => pick.artwork)).toEqual([
      "product",
      "engineering",
    ]);
  });
});
