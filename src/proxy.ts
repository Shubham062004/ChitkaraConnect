import { policy } from "@/lib/policy";
import { resetCookie, routeFor, type Access } from "@/lib/access";
import { createServerClient } from "@supabase/ssr";
import { NextRequest, NextResponse } from "next/server";
import { campus, isConfigured } from "@/lib/schema";

export async function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = policy(
    nonce,
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NODE_ENV === "development",
  );
  request.headers.set("Content-Security-Policy", csp);
  const forward = () => {
    const result = NextResponse.next({ request });
    result.headers.set("Content-Security-Policy", csp);
    result.headers.set("Cache-Control", "private, no-store");
    return result;
  };
  let response = forward();

  const path = request.nextUrl.pathname;
  const navigate = (access: Access) => {
    const destination = routeFor(path, access);
    if (destination) {
      const target = NextResponse.redirect(new URL(destination, request.url));
      response.cookies.getAll().forEach((c) => target.cookies.set(c));
      response = target;
    }
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  };
  if (request.cookies.has(resetCookie)) {
    if (
      path !== "/change-password" &&
      request.method !== "GET" &&
      request.method !== "HEAD"
    )
      return new NextResponse(null, {
        status: 403,
        headers: { "Cache-Control": "no-store" },
      });
    return navigate("recovery");
  }
  if (!isConfigured()) return navigate("guest");
  const db = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(values) {
          values.forEach(({ name, value }) => request.cookies.set(name, value));
          response = forward();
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

  // Actions check their own user and input. Never replay a form POST as a redirect.
  if (request.method !== "GET" && request.method !== "HEAD") return response;
  if (!user || !campus.safeParse(user.email).success) return navigate("guest");
  if (user.id === process.env.RECOVERY_ADMIN_USER_ID) {
    response.headers.set("Cache-Control", "private, no-store");
    if (path === "/admin/login" || path === "/admin/password-requests")
      return response;
    const redirect = NextResponse.redirect(
      new URL("/admin/login", request.url),
    );
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    redirect.headers.set("Cache-Control", "private, no-store");
    return redirect;
  }
  let data: {
    onboarding_complete: boolean | null;
    deactivated_at?: string | null;
  } | null = null;
  const { data: fullProfile, error } = await db
    .from("profiles")
    .select("onboarding_complete,deactivated_at")
    .eq("id", user.id)
    .maybeSingle();
  if (error?.code === "42703") {
    const { data: basicProfile, error: basicError } = await db
      .from("profiles")
      .select("onboarding_complete")
      .eq("id", user.id)
      .maybeSingle();
    if (basicError)
      return new NextResponse(
        "Could not load your profile. Refresh to try again.",
        { status: 503, headers: { "Cache-Control": "no-store" } },
      );
    data = basicProfile;
  } else if (error) {
    return new NextResponse(
      "Could not load your profile. Refresh to try again.",
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  } else {
    data = fullProfile;
  }
  if (data?.deactivated_at) return navigate("guest");
  return navigate(data?.onboarding_complete ? "complete" : "incomplete");
}
export const config = {
  matcher: [
    "/((?!_next/static|_next/image|_next/webpack-hmr|icons/|favicon.ico|manifest.webmanifest|og-image.png|campus.webp).*)",
  ],
};
