import type { GitHubContributionDay } from "@/lib/features/github";

export type Day = Omit<GitHubContributionDay, "date"> & { date: Date };
export type Range = { start: number; length: number };

export function visibleDays(
  calendar: GitHubContributionDay[],
  narrow: boolean,
  month?: string
): Day[] {
  // GitHub supplies Sunday-first weeks and a partial final week. Keep its date and quartile.
  const latestStart = Math.max(0, Math.ceil(calendar.length / 7) - 26);
  const monthEnd = month ? calendar.findLastIndex((day) => day.date.startsWith(month)) : -1;
  // Keep the recent window stable until navigation reaches an earlier month.
  const firstWeek =
    monthEnd >= 0 && monthEnd < latestStart * 7
      ? Math.max(0, Math.floor(monthEnd / 7) - 13)
      : latestStart;
  const visible = narrow ? calendar.slice(firstWeek * 7, (firstWeek + 26) * 7) : calendar;
  return visible.map((day) => ({ ...day, date: new Date(day.date) }));
}

export function summarize(days: Day[]) {
  let total = 0;
  let run = 0;
  let longest: Range = { start: 0, length: 0 };
  let best = 0;
  days.forEach(({ count }, index) => {
    total += count;
    run = count ? run + 1 : 0;
    if (run > longest.length) longest = { start: index - run + 1, length: run };
    if (count > days[best].count) best = index;
  });
  return {
    total,
    longest,
    current: { start: days.length - run, length: run },
    busiest: { start: best, length: total ? 1 : 0 },
  };
}
