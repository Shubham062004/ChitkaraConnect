"use server";
import { command, recoveryEnabled, source } from "@/lib/recovery";
import { campus } from "@/lib/schema";

export async function requestPassword(form: FormData) {
  const email = campus.safeParse(form.get("email"));
  if (!email.success) return "Use your Chitkara email";
  if (!recoveryEnabled()) return "Recovery is unavailable.";
  try {
    await Promise.all([
      form.get("website")
        ? null
        : command("request", { email: email.data, source: await source() }),
      new Promise((resolve) => setTimeout(resolve, 600)),
    ]);
    return "If this account is eligible, an admin will review the request and contact the registered campus address.";
  } catch {
    return "Recovery is temporarily unavailable. Please try again later.";
  }
}
