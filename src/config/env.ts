/**
 * Shared env helpers for the admin frontend.
 *
 * Browser calls stay on same origin (/api/admin/...).
 * A Route Handler proxies them to the Inland API using env read at request time
 * (not baked into next.config at build time — that caused Railway/Vercel misses).
 */

function stripQuotes(value: string): string {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

/**
 * Resolve API origin from env.
 * Accepts origin (`https://api.example.com`) or FrontEnd-style `…/api/v1` (suffix stripped).
 * Strips accidental quotes from Railway/Vercel raw editors.
 */
export function resolveApiOrigin(raw: string | undefined | null): string {
  const cleaned = stripQuotes(raw || "").replace(/\/+$/, "").replace(/\/api\/v1$/i, "");
  return cleaned || "http://localhost:4002";
}

/**
 * Read API origin at call time (every request / server render).
 * Preference: API_URL → ADMIN_API_URL → NEXT_PUBLIC_API_URL.
 */
export function getApiOrigin(): string {
  return resolveApiOrigin(
    process.env.API_URL || process.env.ADMIN_API_URL || process.env.NEXT_PUBLIC_API_URL,
  );
}

/** @deprecated Prefer getApiOrigin() so runtime env is always current. */
export const API_ORIGIN = getApiOrigin();

/** Same-origin admin API prefix used by browser fetch. */
export const ADMIN_API_PREFIX = "/api/admin";
