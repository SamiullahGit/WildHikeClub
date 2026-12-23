import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Refreshes the Supabase session cookie on every request and keeps
 * signed-out visitors away from /admin. The admin layout re-checks the
 * `admin` role server-side, so this is a first line of defence only.
 */
export async function middleware(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return NextResponse.next();

  let response = NextResponse.next({ request });

  const supabase = createServerClient(url, anon, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  // Planning a custom trip needs an account (like reserving a seat), so the
  // request can be followed in the member's dashboard.
  const isCustom = path === "/custom" || path.startsWith("/custom/");
  if (!user && (path.startsWith("/admin") || path.startsWith("/account") || isCustom)) {
    const login = request.nextUrl.clone();
    login.pathname = "/login";
    // Keep the query too, so /account?view=bookings comes back to the bookings list after sign-in.
    const next = encodeURIComponent(request.nextUrl.pathname + request.nextUrl.search);
    login.search = isCustom ? `?mode=signup&reason=custom&next=${next}` : `?next=${next}`;
    return NextResponse.redirect(login);
  }

  // Role-based home, enforced on the server: admins always get the admin
  // portal, members their own dashboard. (/login?mode=update is the
  // password-reset screen, so it's left alone.)
  const onLogin = path === "/login" && request.nextUrl.searchParams.get("mode") !== "update";
  if (user && (onLogin || path.startsWith("/account"))) {
    const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
    const home = profile?.role === "admin" ? "/admin" : "/account";
    const next = request.nextUrl.searchParams.get("next");
    const target = onLogin && next && next.startsWith("/") && !next.startsWith("//") ? next : home;
    if (onLogin || (home === "/admin" && path.startsWith("/account"))) {
      const dest = request.nextUrl.clone();
      dest.pathname = target.split("?")[0];
      dest.search = target.includes("?") ? target.slice(target.indexOf("?")) : "";
      return withCookies(NextResponse.redirect(dest), response);
    }
  }

  return response;
}

/** Keep any refreshed auth cookies when redirecting. */
function withCookies(redirect: NextResponse, from: NextResponse) {
  from.cookies.getAll().forEach((c) => redirect.cookies.set(c));
  return redirect;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/rates|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
