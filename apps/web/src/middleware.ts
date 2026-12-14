import { updateSession } from "@/lib/supabase/middleware";
import { canonicalRedirectUrl } from "@/lib/canonical-host";
import { NextResponse, type NextRequest } from "next/server";

export async function middleware(request: NextRequest) {
  const target = canonicalRedirectUrl(
    process.env.CANONICAL_HOST,
    request.headers.get("host"),
    request.nextUrl.pathname,
    request.nextUrl.search,
  );
  // 308 conserva el método (un POST sigue siendo POST).
  if (target) return NextResponse.redirect(target, 308);

  return await updateSession(request);
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public assets
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
