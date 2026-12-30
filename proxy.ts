import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isConfigured, SUPABASE_KEY, SUPABASE_URL } from "@/lib/env";

const PUBLIC_PATHS = ["/login", "/forgot-password", "/auth/", "/setup"];

/**
 * Keeps the sign-in cookies fresh and sends signed-out visitors to the login
 * page. This is a convenience, not the lock: the database checks every request.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (!isConfigured) {
    return pathname === "/setup" ? NextResponse.next() : NextResponse.redirect(new URL("/setup", request.url));
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list, headers) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
      },
    },
  });
  const { data } = await supabase.auth.getClaims();

  const isPublic = PUBLIC_PATHS.some((p) => pathname === p || (p.endsWith("/") && pathname.startsWith(p)));
  const redirectTo = !data && !isPublic ? "/login" : data && pathname === "/login" ? "/" : null;
  if (!redirectTo) return response;

  const url = new URL(redirectTo, request.url);
  if (redirectTo === "/login" && pathname !== "/") url.searchParams.set("next", pathname + request.nextUrl.search);
  const redirect = NextResponse.redirect(url);
  response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  return redirect;
}

export const config = {
  matcher: [
    "/((?!_next/|icons/|images/|splash/|sw\\.js|offline\\.html|manifest\\.webmanifest|favicon\\.ico|.*\\.(?:png|jpg|svg|ico)$).*)",
  ],
};
