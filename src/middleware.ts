import { NextResponse, type NextRequest } from "next/server";
import { rateLimit } from "@/lib/rate-limit";

/**
 * Two cheap, high-value checks run before any page or route handler:
 *
 * 1. A session-cookie presence check gates `/dashboard/*` so signed-out visitors
 *    are redirected to login instead of rendering a dashboard shell. This is a
 *    UX shortcut, not authorization: every page and API route still verifies the
 *    session and membership on the server.
 * 2. Credential sign-in callbacks are rate limited per IP to slow brute-force
 *    attempts.
 */

const SESSION_COOKIE_NAMES = [
  "authjs.session-token",
  "__Secure-authjs.session-token",
];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname === "/api/auth/callback/credentials") {
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip")?.trim() ||
      "unknown";
    const limited = rateLimit(`login:${ip}`, { limit: 10, windowMs: 60_000 });
    if (!limited.ok) {
      return new NextResponse(
        JSON.stringify({
          error: "Too many sign-in attempts. Try again in a minute.",
        }),
        {
          status: 429,
          headers: {
            "content-type": "application/json",
            "retry-after": String(limited.retryAfterSeconds),
          },
        },
      );
    }
  }

  if (pathname.startsWith("/dashboard")) {
    const hasSession = SESSION_COOKIE_NAMES.some((name) =>
      request.cookies.has(name),
    );
    if (!hasSession) {
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      url.search = "";
      url.searchParams.set("callbackUrl", pathname);
      return NextResponse.redirect(url);
    }
  }

  return NextResponse.next();
}

export const config = {
  // `:path*` is zero-or-more, but `/dashboard` is listed explicitly so the
  // dashboard index is never skipped by a matcher edge case.
  matcher: ["/dashboard", "/dashboard/:path*", "/api/auth/callback/credentials"],
};
