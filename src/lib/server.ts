import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { campus, isConfigured, person } from "./schema";
export async function server() {
  const jar = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => jar.getAll(),
        setAll(values) {
          try {
            values.forEach(({ name, value, options }) =>
              jar.set(name, value, options),
            );
          } catch {
            /* Read-only server components rely on proxy refresh. */
          }
        },
      },
    },
  );
}

// Share the authenticated inbox response between the app shell and the room
// for the current render. React gives each request its own cache.
export const readInbox = cache(async () => (await server()).rpc("inbox"));

export const account = cache(async () => {
  if (!isConfigured()) return null;
  const db = await server();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user || !campus.safeParse(user.email).success) return null;
  const { data, error } = await db
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();
  if (error) throw new Error("Could not load your profile.");
  if (data?.deactivated_at) return null;
  return {
    id: user.id,
    restriction:
      data?.restricted_until === "infinity" ||
      Date.parse(data?.restricted_until) > Date.now()
        ? String(data.restricted_until)
        : null,
    isAdmin: data?.is_admin === true,
    email: user.email!,
    // The V2.0 schema lacks this column. Do not offer a control until it exists.
    discoveryPaused:
      typeof data?.discovery_paused === "boolean"
        ? (data.discovery_paused as boolean)
        : null,
    profile: data?.onboarding_complete ? person.parse(data) : null,
  };
});
export async function current() {
  const user = await account();
  if (!user) redirect("/login");
  if (user.isAdmin) redirect("/admin");
  if (!user.profile) redirect("/onboarding");
  return { ...user, profile: user.profile };
}
