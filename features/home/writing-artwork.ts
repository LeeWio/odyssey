import type { PostDigestResponse } from "@/lib/features/post";

const illustrations = ["product", "engineering", "design"] as const;

export const FEATURED_WRITING_LIMIT = illustrations.length;

function artworkForTopic(slug = "") {
  if (/design|typography|visual|ux|^ui\b/i.test(slug)) return "design";
  if (/product|editorial/i.test(slug)) return "product";
  if (/backend|frontend|tech|engineer|devops|software|architecture/i.test(slug))
    return "engineering";
}

// Reserve matching artwork before filling the remaining slots, without changing editorial order.
export function illustratedPosts(posts: readonly PostDigestResponse[]) {
  const picks = posts.slice(0, FEATURED_WRITING_LIMIT);
  const unused = new Set(illustrations);
  const matches = picks.map(({ category }) => {
    const topic = artworkForTopic(category?.slug);
    return topic && unused.delete(topic) ? topic : undefined;
  });
  const remaining = [...unused];
  return picks.map((post, index) => ({
    post,
    artwork: matches[index] ?? remaining.shift()!,
  }));
}
