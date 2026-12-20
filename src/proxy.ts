import { createServerClient } from "@supabase/ssr";
import { NextRequest, NextResponse } from "next/server";
import { campus, configured } from "@/lib/schema";

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const protectedRoute = /^\/(discover|chats|profile|matches)(\/|$)/.test(
    request.nextUrl.pathname,
  );
  const login = () => NextResponse.redirect(new URL("/login", request.url));
  if (!configured) return protectedRoute ? login() : response;
  const db = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(values) {
          values.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          values.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );
  const {
    data: { user },
  } = await db.auth.getUser();
  const valid = user && campus.safeParse(user.email).success;
  if (request.method === "GET") {
    const target =
      protectedRoute && !valid
        ? login()
        : valid && ["/", "/login"].includes(request.nextUrl.pathname)
          ? NextResponse.redirect(new URL("/discover", request.url))
          : null;
    if (target) {
      response.cookies.getAll().forEach((c) => target.cookies.set(c));
      return target;
    }
  }
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
export const config = {
  matcher: [
    "/",
    "/login",
    "/signup",
    "/discover/:path*",
    "/matches/:path*",
    "/chats/:path*",
    "/profile/:path*",
  ],
};
