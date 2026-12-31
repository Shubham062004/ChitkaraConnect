import "server-only";
import { createClient } from "@supabase/supabase-js";
import { createHash, randomBytes } from "node:crypto";
import { headers } from "next/headers";
import { enabled } from "./operator";
import type { Database } from "./database.types";

export function recoveryEnabled() {
  return enabled();
}

export function isolatedAuth(privileged = false) {
  if (privileged && !recoveryEnabled())
    throw new Error("Recovery is disabled.");
  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    privileged
      ? process.env.SUPABASE_RECOVERY_SECRET_KEY!
      : process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    },
  );
}

export async function command(
  op: string,
  args: Database["public"]["Functions"]["recovery_command"]["Args"]["args"],
): Promise<unknown> {
  const { data, error } = await isolatedAuth(true).rpc("recovery_command", {
    op,
    args,
  });
  if (error) throw new Error("Recovery service unavailable.");
  return data;
}

export function randomToken() {
  return randomBytes(32).toString("base64url");
}

export function digest(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function source() {
  const ip = process.env.VERCEL
    ? (await headers()).get("x-vercel-forwarded-for")
    : null;
  return digest(ip || "shared");
}

export function lifetime() {
  const value = Number(process.env.RECOVERY_TTL_MINUTES);
  return Number.isInteger(value) && value >= 1 && value <= 60 ? value : 30;
}
