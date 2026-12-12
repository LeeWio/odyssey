import { z } from "zod";

import { appendApiParams, pageResultSchema, type PageResult } from "@/lib/api";
import { fetchServerApiJson } from "@/lib/api/server-client";
import type { AppLocale } from "@/i18n/locale";

import { PostDigestResponseSchema, type PostDigestResponse } from "./post-contracts";
import type { parseJournalQuery } from "./journal-query";

const JOURNAL_REVALIDATE_SECONDS = 60;
const TopicFacetsSchema = z.object({
  categories: z
    .array(
      z.object({
        id: z.number().optional(),
        name: z.string().optional(),
        slug: z.string().optional(),
        count: z.number().optional(),
      })
    )
    .optional(),
});

export type JournalTopicStories = Record<
  number,
  Pick<PostDigestResponse, "id" | "slug" | "title">[]
>;

export interface PublicJournalInitialData {
  featured: PageResult<PostDigestResponse> | null;
  latest: PageResult<PostDigestResponse> | null;
}

async function readPage<T>(url: string, schema: z.ZodType<T>, locale?: AppLocale) {
  return (
    await fetchServerApiJson(url, schema, {
      locale,
      revalidate: JOURNAL_REVALIDATE_SECONDS,
      tags: ["public-journal"],
    })
  ).data;
}

export async function getJournalTopicStories(): Promise<JournalTopicStories> {
  const facets = await readPage("/api/v1/public/blog/facets", TopicFacetsSchema);
  const topics = (facets?.categories ?? [])
    .filter(({ id, name, slug, count }) => id != null && name && slug && (count ?? 0) > 0)
    .slice(0, 3);

  const stories = await Promise.all(
    topics.map(async ({ id }) => {
      const page = await readPage(
        appendApiParams("/api/v1/public/blog/posts/digest", { categoryId: id, page: 0, size: 2 }),
        pageResultSchema(PostDigestResponseSchema.pick({ id: true, slug: true, title: true }))
      );
      return [id, page?.list.filter((post) => post.slug) ?? []] as const;
    })
  );
  return Object.fromEntries(stories);
}

export async function getPublicJournalInitialData({
  featuredSize = 8,
  latestSize = 12,
  query,
}: {
  featuredSize?: number;
  latestSize?: number;
  query?: ReturnType<typeof parseJournalQuery>;
} = {}): Promise<PublicJournalInitialData> {
  const [featured, latest] = await Promise.all([
    featuredSize <= 0 || (query && (query.keyword || query.categoryId || query.page > 0))
      ? null
      : readPage(
          appendApiParams("/api/v1/public/blog/posts/featured", { page: 0, size: featuredSize }),
          pageResultSchema(PostDigestResponseSchema)
        ),
    readPage(
      appendApiParams("/api/v1/public/blog/posts/digest", query ?? { page: 0, size: latestSize }),
      pageResultSchema(PostDigestResponseSchema)
    ),
  ]);

  return { featured, latest };
}
