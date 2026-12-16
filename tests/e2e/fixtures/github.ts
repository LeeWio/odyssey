import type { GitHubActivityResponse } from "@/lib/features/github";

export const repository = {
  nameWithOwner: "LeeWio/odyssey",
  url: "https://github.com/LeeWio/odyssey",
};
export const githubActivity: GitHubActivityResponse = {
  month: "2026-12",
  periodLabel: "December 2026",
  actor: "wei.li",
  login: "LeeWio",
  profileUrl: "https://github.com/LeeWio",
  commitRepositories: [{ ...repository, count: 12 }],
  latestMergedPullRequest: {
    title: "Refine the home page",
    description: "Update the home page layout.",
    repositoryNameWithOwner: repository.nameWithOwner,
    url: `${repository.url}/pull/235`,
    mergedAt: "2026-12-01T13:55:55Z",
    additions: 80,
    deletions: 901,
    commentCount: 1,
  },
  issueRepositories: [{ ...repository, count: 2 }],
  reviewRepositories: [{ ...repository, count: 3 }],
  totalCommits: 12,
  totalIssues: 2,
  openIssues: 1,
  closedIssues: 1,
  totalReviews: 3,
  latestReviewAt: "2026-12-02T12:00:00Z",
  contributionDays: Array.from({ length: 368 }, (_, i) => {
    const date = new Date(Date.UTC(2025, 11, 14 + i)).toISOString().slice(0, 10);
    const count = i % 7 === 0 ? 0 : 1;
    return { date, count, level: count };
  }),
  fetchedAt: "2026-12-16T12:00:00Z",
  available: true,
};
