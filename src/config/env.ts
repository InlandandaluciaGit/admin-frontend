/**
 * Shared env helpers for the admin frontend.
 * Browser calls stay on same origin (/api/admin/...); Next rewrites use this origin.
 */

export function resolveApiOrigin(raw: string | undefined | null): string {
  return (raw || "http://localhost:4002")
    .trim()
    .replace(/\/+$/, "")
    .replace(/\/api\/v1$/i, "");
}

/** Inland API origin from NEXT_PUBLIC_API_URL (suffix /api/v1 stripped when present). */
export const API_ORIGIN = resolveApiOrigin(process.env.NEXT_PUBLIC_API_URL);

/** Same-origin admin API prefix used by browser fetch (proxied via next.config rewrites). */
export const ADMIN_API_PREFIX = "/api/admin";
