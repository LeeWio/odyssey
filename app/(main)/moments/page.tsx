import { getPublicMomentsInitialPage } from "@/lib/features/moment/server";
import { parsePageParam } from "@/lib/utils/pagination";
import { MomentContent } from "@/features/moment/components/moment-content";
import { MomentsPage } from "@/features/moment/route-entries";

export default async function MomentsRoute({
  searchParams,
}: {
  searchParams: Promise<{ page?: string | string[]; topic?: string | string[] }>;
}) {
  const params = await searchParams;
  const page = parsePageParam((Array.isArray(params.page) ? params.page[0] : params.page) ?? null);
  const topic = (Array.isArray(params.topic) ? params.topic[0] : params.topic) || undefined;
  const initialPage = await getPublicMomentsInitialPage(12, page, topic);
  const initialContent = initialPage
    ? Object.fromEntries(
        initialPage.list.map(({ id, content }) => [
          id,
          <MomentContent key={id} content={content} />,
        ])
      )
    : undefined;

  return (
    <MomentsPage initialPage={initialPage} initialTopic={topic} initialContent={initialContent} />
  );
}
