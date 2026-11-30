import type { NextConfig } from "next";

/**
 * API proxy is implemented as a runtime Route Handler:
 *   src/app/api/admin/[...path]/route.ts
 *
 * Do not put API rewrites here — next.config is easy to bake at build time
 * without Railway/Vercel env, which caused repeated /api/admin 404s.
 */
const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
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
