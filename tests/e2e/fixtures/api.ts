import { createServer } from "node:http";

import { githubActivity } from "./github";
import { articles, designArticle } from "./articles";
import { featured, journalCategories, journalFallbackPrefix, stories, story } from "./journal";
import { lifeListCategories, lifeListFixture, lifeListPath } from "./life-list";

const origin = new URL(process.env.E2E_FIXTURE_ORIGIN ?? "http://127.0.0.1:3181");
const blogPosts = "/api/v1/public/blog/posts";
const analyticsPageviews = "/api/v1/public/analytics/pageviews";

let failNextOverview = false;

createServer((request, response) => {
  const url = new URL(request.url ?? "/", origin);
  const { pathname } = url;
  const send = (status: number, data: unknown = null) => {
    response.writeHead(status, { "Content-Type": "application/json" });
    response.end(
      JSON.stringify({ code: status, message: status === 200 ? "OK" : "Fixture unavailable", data })
    );
  };

  // Browser route interception cannot reach Next's server-side fetch.
  if (request.method === "POST" && pathname === "/__test/fail-next-overview") {
    failNextOverview = true;
    return send(200);
  }
  if (request.method === "POST" && pathname === analyticsPageviews) return send(200);
  if (request.method !== "GET") return send(405);
  if (pathname === "/api/v1/public/seo/sitemap.xml") {
    response.writeHead(200, { "Content-Type": "application/xml" });
    response.end(
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://easylove.top/single/design-foundation</loc></url></urlset>'
    );
    return;
  }
  if (pathname === "/api/v1/public/github/activity" && !url.search) {
    if (failNextOverview) {
      failNextOverview = false;
      return send(503);
    }
    return send(200, githubActivity);
  }
  if (pathname === "/api/v1/public/music/home") return send(200, []);
  if (pathname === "/api/v1/admin/music")
    return send(200, { list: [], page: 1, total: 0, size: 12, totalPages: 0 });
  if (pathname === "/health") return send(200, { ready: true });
  if (pathname === `${lifeListPath}/1`) return send(200, lifeListFixture(url.searchParams).list[0]);
  if (pathname === lifeListPath) return send(200, lifeListFixture(url.searchParams));
  if (pathname === `${lifeListPath}/categories`) return send(200, lifeListCategories);
  if (pathname === "/api/v1/public/blog/facets") {
    const now = new Date();
    const previousMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
    return send(200, {
      totalPublishedCount: 3,
      archives: [
        { year: previousMonth.getUTCFullYear(), month: previousMonth.getUTCMonth() + 1, count: 3 },
      ],
      categories: journalCategories,
      tags: [],
    });
  }
  if (pathname === "/api/v1/public/moments/809" || pathname === "/api/v1/public/moments/810") {
    const isPublic = pathname.endsWith("/809");
    return send(200, {
      id: isPublic ? 809 : 810,
      content: isPublic ? "An older Moment opened directly from an email." : "Private Moment.",
      visibility: isPublic ? "public" : "private",
      authorName: "Fixture author",
      createdAt: "2026-10-01T00:00:00Z",
      updatedAt: "2026-10-01T00:00:00Z",
      likesCount: 0,
      commentsCount: 0,
      images: [],
      topics: [],
    });
  }
  if (
    pathname === blogPosts ||
    pathname === `${blogPosts}/featured` ||
    pathname === `${blogPosts}/digest`
  ) {
    const keyword = url.searchParams.get("keyword")?.toLowerCase();
    // These journeys exercise the journal's browser query after an SSR fetch fails.
    if (pathname.endsWith("/digest") && keyword?.startsWith(journalFallbackPrefix)) {
      return send(503);
    }
    const categoryId = url.searchParams.get("categoryId");
    const page = Number(url.searchParams.get("page")) || 0;
    const size = Number(url.searchParams.get("size")) || 12;
    if (pathname.endsWith("/digest") && size === 2 && categoryId) {
      const first = Number(categoryId) * 2 + 3;
      return send(200, {
        list: [story(first), story(first + 1)],
        total: 2,
        page: 0,
        size,
        totalPages: 1,
      });
    }
    const pool = pathname.endsWith("/featured") ? featured : [...stories, designArticle];
    const matching = pool.filter(
      (post) =>
        (!keyword || `${post.title} ${post.slug}`.toLowerCase().includes(keyword)) &&
        (!categoryId || String(post.category?.id) === categoryId)
    );
    return send(200, {
      list: matching.slice(page * size, (page + 1) * size),
      total: matching.length,
      page,
      size,
      totalPages: Math.ceil(matching.length / size),
    });
  }
  if (pathname === "/api/v1/public/columns/understanding-max96781") {
    return send(200, {
      slug: "understanding-max96781",
      isPublished: true,
      postsCount: 9,
      posts: [{ ...story(47), slug: "max96781-automotive-display-overview" }],
    });
  }
  if (pathname.startsWith(`${blogPosts}/`)) {
    const slug = pathname.slice(blogPosts.length + 1);
    if (slug.endsWith("/related")) return send(200, []);
    if (slug === "unavailable-article") return send(503);
    if (slug === "sa8295p-display-architecture-features") {
      return send(200, { ...story(29), slug, readingTimeMinutes: 23 });
    }
    if (slug === "dp0-dp02") return send(200, { ...story(30), slug });
    if (slug === "memories-of-grandpa") {
      return send(200, {
        ...story(28),
        slug,
        readingTimeMinutes: 43,
        category: { ...story(28).category, slug: "loose-thoughts" },
      });
    }

    const article = articles.get(slug);
    return article ? send(200, article) : send(404);
  }
  return send(404);
}).listen(Number(origin.port), "127.0.0.1");
