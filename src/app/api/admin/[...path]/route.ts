import { getApiOrigin } from "@/config/env";

/**
 * Runtime proxy: /api/admin/* → ${API_ORIGIN}/api/admin/*
 *
 * Reads API_URL / ADMIN_API_URL / NEXT_PUBLIC_API_URL on every request so
 * Railway/Vercel env changes apply without rebuilding next.config rewrites.
 *
 * Note: do not export `dynamic` / `runtime` — incompatible with cacheComponents.
 */
async function proxy(request: Request, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  const origin = getApiOrigin();
  const incoming = new URL(request.url);
  const target = `${origin}/api/admin/${path.map(encodeURIComponent).join("/")}${incoming.search}`;

  const headers = new Headers();
  const forward = ["accept", "accept-language", "content-type", "cookie", "x-forwarded-for", "user-agent"];
  for (const name of forward) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  // Preserve client IP for API rate limits when behind Railway/Vercel.
  if (!headers.has("x-forwarded-for")) {
    const ip = request.headers.get("x-real-ip");
    if (ip) headers.set("x-forwarded-for", ip);
  }

  let body: ArrayBuffer | undefined;
  if (request.method !== "GET" && request.method !== "HEAD") {
    body = await request.arrayBuffer();
  }

  let upstream: Response;
  try {
    upstream = await fetch(target, {
      method: request.method,
      headers,
      body,
      redirect: "manual",
      cache: "no-store",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Upstream unreachable";
    return Response.json(
      {
        success: false,
        error: "UPSTREAM_UNREACHABLE",
        message: "Unable to reach the Inland API. Check API_URL / NEXT_PUBLIC_API_URL on this service.",
        detail: message,
        targetOrigin: origin,
      },
      { status: 502 },
    );
  }

  const responseHeaders = new Headers();
  const passThrough = ["content-type", "content-disposition", "content-length", "cache-control", "x-content-type-options"];
  for (const name of passThrough) {
    const value = upstream.headers.get(name);
    if (value) responseHeaders.set(name, value);
  }

  // Forward Set-Cookie so login sessions work through the same-origin proxy.
  const setCookies =
    typeof upstream.headers.getSetCookie === "function"
      ? upstream.headers.getSetCookie()
      : upstream.headers.get("set-cookie")
        ? [upstream.headers.get("set-cookie")!]
        : [];
  for (const cookie of setCookies) {
    responseHeaders.append("set-cookie", cookie);
  }

  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: responseHeaders,
  });
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
export const OPTIONS = proxy;
