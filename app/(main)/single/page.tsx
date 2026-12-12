import { BlogIndex } from "@/features/blog/index/blog-index";
import {
  getJournalReadingPicks,
  getJournalTopicStories,
  getPublicJournalInitialData,
} from "@/lib/features/post/server";
import { parseJournalQuery } from "@/lib/features/post/journal-query";

interface BlogIndexPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function BlogIndexPage({ searchParams }: BlogIndexPageProps) {
  const params = await searchParams;
  const query = parseJournalQuery((key) => {
    const value = params[key];
    return (Array.isArray(value) ? value[0] : value) ?? null;
  });
  const initialData = getPublicJournalInitialData({ featuredSize: 0, query });
  const showTopics = !query.keyword && !query.categoryId && query.page === 0;
  const readingPicks = showTopics ? getJournalReadingPicks() : null;
  const topicStories = showTopics ? getJournalTopicStories() : null;

  return (
    <BlogIndex
      initialData={await initialData}
      readingPicks={readingPicks}
      topicStories={topicStories}
    />
  );
}
