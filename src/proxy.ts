import { routeFor, type Access } from "@/lib/access";
import { createServerClient } from "@supabase/ssr";
import { NextRequest, NextResponse } from "next/server";
import { campus, configured } from "@/lib/schema";

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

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
  if (!configured) return navigate("guest");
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

  // Actions check their own user and input. Never replay a form POST as a redirect.
  if (request.method !== "GET" && request.method !== "HEAD") return response;
  if (!user || !campus.safeParse(user.email).success) return navigate("guest");
  const { data, error } = await db
    .from("profiles")
    .select("onboarding_complete")
    .eq("id", user.id)
    .maybeSingle();
  if (error)
    return new NextResponse(
      "Could not load your profile. Refresh to try again.",
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  return navigate(data?.onboarding_complete ? "complete" : "incomplete");
}
export const config = {
  matcher: [
    "/((?!_next/static|_next/image|_next/webpack-hmr|icons/|favicon.ico|manifest.webmanifest|og-image.png|campus.webp).*)",
  ],
};
