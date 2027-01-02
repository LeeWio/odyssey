import { parsePageParam } from "@/lib/utils/pagination";

export const JOURNAL_PAGE_SIZE = 12;

export function parseJournalQuery(get: (key: string) => string | null) {
  const category = Number(get("category"));
  return {
    keyword: get("q")?.trim() || undefined,
    categoryId: Number.isSafeInteger(category) && category > 0 ? category : undefined,
    page: parsePageParam(get("page")) - 1,
    size: JOURNAL_PAGE_SIZE,
  };
}

export function parseJournalView(get: (key: string) => string | null) {
  const query = parseJournalQuery(get);
  const showOverview =
    !query.keyword && !query.categoryId && query.page === 0 && get("view") !== "all";
  return { showOverview, query: showOverview ? { ...query, size: 2 } : query };
}
