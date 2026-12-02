import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { hasSessionCookie } from "@/lib/session-cookie";

function hasSession(request: NextRequest): boolean {
  return hasSessionCookie(
    request.cookies.getAll().filter((cookie) => cookie.value).map((cookie) => cookie.name),
  );
}

// Refreshes the session cookie. Each page and Server Action checks access by itself.
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const arrivedWithSession = hasSession(request);
  try {
    const supabase = createServerClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_PUBLISHABLE_KEY!,
      {
        cookieOptions: { httpOnly: true, secure: process.env.NODE_ENV === "production" },
        cookies: {
          getAll: () => request.cookies.getAll(),
          setAll(cookiesToSet, headers) {
            cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
            response = NextResponse.next({ request });
            cookiesToSet.forEach(({ name, value, options }) =>
              response.cookies.set(name, value, options),
            );
            Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
          },
        },
      },
    );
    await supabase.auth.getClaims();
  } catch {
    // An Auth failure must not take the page down.
  }
  // A refused renewal erases the cookie. Without this, the person would see the empty guest wallet and
  // think that the account was lost.
  if (
    arrivedWithSession &&
    !hasSession(request) &&
    request.method === "GET" &&
    request.nextUrl.pathname.startsWith("/carteira")
  ) {
    const login = NextResponse.redirect(new URL("/entrar", request.url));
    response.cookies.getAll().forEach((cookie) => login.cookies.set(cookie));
    return login;
  }
  return response;
}

export const config = {
  matcher: [
    "/carteira/:path*",
    "/questionario",
    "/conta",
    "/entrar",
    "/nova-senha",
    "/dados/:path*",
  ],
};
