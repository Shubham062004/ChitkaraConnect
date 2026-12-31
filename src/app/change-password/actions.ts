"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import {
  command,
  digest,
  isolatedAuth,
  randomToken,
  recoveryEnabled,
  source,
} from "@/lib/recovery";
import { credentials, passwordPair } from "@/lib/schema";
import { resetCookie } from "@/lib/access";
import { server } from "@/lib/server";

export async function redeem(input: unknown) {
  const failed =
    "Check the email and temporary credential, or request a new one.";
  const values = credentials.safeParse(input);
  if (!values.success || !recoveryEnabled()) return failed;
  const { email, password } = values.data;
  if (!/^CC2-[A-Za-z0-9_-]{43}$/.test(password)) return failed;
  const db = await server();
  if ((await db.auth.getUser()).data.user)
    return "Log out before using a temporary credential.";
  const value = randomToken();
  const ok = await command("redeem", {
    email,
    hash: digest(password),
    session: digest(value),
    source: await source(),
  }).catch(() => false);
  if (ok !== true) return failed;
  const jar = await cookies();
  // Start from a clean browser session even if there were stale SSR cookies.
  for (const { name } of jar.getAll())
    if (name.startsWith("sb-") && name.includes("-auth-token"))
      jar.delete(name);
  jar.set(resetCookie, value, {
    path: "/",
    sameSite: "strict",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    maxAge: 600,
  });
  return { destination: "/change-password" };
}

export async function cancelRecovery() {
  const jar = await cookies();
  const token = jar.get(resetCookie)?.value;
  if (token)
    await command("consume", { hash: digest(token) }).catch(() => false);
  jar.delete(resetCookie);
  redirect("/login");
}

export async function completeRecovery(form: FormData) {
  const jar = await cookies();
  const token = jar.get(resetCookie)?.value;
  const parsed = passwordPair.safeParse(Object.fromEntries(form));
  if (!parsed.success) return parsed.error.issues[0].message;
  if (!token || !recoveryEnabled()) return "Recovery expired. Return to Login.";
  const id = z
    .uuid()
    .safeParse(await command("consume", { hash: digest(token) }));
  if (!id.success) return "Session expired or revoked. Return to Login.";
  // Fail closed on an ambiguous network result. Never restore a spent token.
  const updated = await isolatedAuth(true).auth.admin.updateUserById(id.data, {
    password: parsed.data.password,
  });
  if (updated.error)
    return "Could not set the password. Start a new request from Login.";
  jar.delete(resetCookie);
  redirect("/login");
}
