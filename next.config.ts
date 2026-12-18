import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import bundleAnalyzer from "@next/bundle-analyzer";

const withBundleAnalyzer = bundleAnalyzer({
  enabled: process.env.ANALYZE === "true",
});

const nextConfig: NextConfig = {
  distDir: process.env.NEXT_DIST_DIR || ".next",
  output: "standalone",
  serverExternalPackages: ["happy-dom"],

  experimental: {
    // Match Nexus multipart requests for 50 MiB audio plus form headers.
    proxyClientMaxBodySize: "51mb",
    optimizePackageImports: [
      "@heroui/react",
      "@heroui-pro/react",
      "@iconify/react",
      "@paper-design/shaders-react",
      "motion",
    ],
  },

  compiler: {
    removeConsole: process.env.NODE_ENV === "production" ? { exclude: ["error"] } : false,
  },

  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "heroui-assets.nyc3.cdn.digitaloceanspaces.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "img.heroui.chat",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "bvconuycpdvgzbvbkijl.supabase.co",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "3dicons.sgp1.cdn.digitaloceanspaces.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "img.icons8.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "beian.mps.gov.cn",
        pathname: "/web/assets/**",
      },
    ],
  },

  async redirects() {
    const keyword = { type: "query" as const, key: "keyword", value: "(?<legacyKeyword>.*)" };
    const category = { type: "query" as const, key: "categoryId", value: "(?<legacyCategory>.*)" };
    return [
      {
        source: "/blog",
        has: [keyword, category],
        destination: "/single?q=:legacyKeyword&category=:legacyCategory",
        permanent: true,
      },
      { source: "/blog", has: [keyword], destination: "/single?q=:legacyKeyword", permanent: true },
      {
        source: "/blog",
        has: [category],
        destination: "/single?category=:legacyCategory",
        permanent: true,
      },
      { source: "/blog", destination: "/single", permanent: true },
    ];
  },

  async headers() {
    return [
      {
        source: "/christmas/download",
        headers: [{ key: "Content-Disposition", value: 'attachment; filename="christmas.html"' }],
      },
    ];
  },

  async rewrites() {
    const isDev = process.env.NODE_ENV === "development";
    const apiHost = process.env.API_URL || (isDev ? "http://127.0.0.1:8080" : "http://api:8080");

    return [
      { source: "/christmas", destination: "/christmas/index.html" },
      { source: "/christmas/download", destination: "/christmas/index.html" },
      {
        source: "/api/v1/:path*",
        destination: `${apiHost}/api/v1/:path*`,
      },
      {
        source: "/oauth2/:path*",
        destination: `${apiHost}/oauth2/:path*`,
      },
      {
        source: "/login/oauth2/:path*",
        destination: `${apiHost}/login/oauth2/:path*`,
      },
    ];
  },
};

const withNextIntl = createNextIntlPlugin();

export default withBundleAnalyzer(withNextIntl(nextConfig));
