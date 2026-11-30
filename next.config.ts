import type { NextConfig } from "next";

/**
 * Base URL of the Inland API (BackEnd/). Browser calls stay on this app's
 * origin (/api/admin/...); Next.js rewrites them here.
 * Accepts either an origin (`http://localhost:4002`) or a FrontEnd-style
 * value that ends with `/api/v1` — the `/api/v1` suffix is stripped.
 */
function resolveApiOrigin(raw: string | undefined): string {
  return (raw || "http://localhost:4002")
    .trim()
    .replace(/\/+$/, "")
    .replace(/\/api\/v1$/i, "");
}

const API_ORIGIN = resolveApiOrigin(process.env.NEXT_PUBLIC_API_URL);

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  async rewrites() {
    return [
      {
        source: "/api/admin/:path*",
        destination: `${API_ORIGIN}/api/admin/:path*`,
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
