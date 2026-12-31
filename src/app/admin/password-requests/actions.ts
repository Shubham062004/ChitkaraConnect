"use server";

import { z } from "zod";
import { operator } from "@/lib/operator";
import {
  command,
  digest,
  isolatedAuth,
  lifetime,
  randomToken,
} from "@/lib/recovery";
import { campus } from "@/lib/schema";

const input = z.object({
  password: z.string().min(8).max(128),
  code: z.string().regex(/^\d{6}$/),
  op: z.enum(["list", "approve", "reject", "issue", "sent", "revoke"]),
  id: z.uuid().optional(),
  search: z.string().trim().max(254),
  filter: z.string().max(15),
  offset: z.number().int().min(0).max(100000),
});
const rows = z.array(
  z.object({
    id: z.uuid(),
    email: campus,
    status: z.string(),
    created_at: z.string(),
    expires_at: z.string().nullable(),
    history: z.array(
      z.object({
        event: z.string(),
        at: z.string(),
        actor: z.uuid().nullable(),
      }),
    ),
  }),
);

export type Review = {
  error?: string;
  requests?: z.infer<typeof rows>;
  template?: string;
};

export async function review(data: unknown): Promise<Review> {
  const invalid = {
    error: "Check your password and a fresh authenticator code.",
  };
  try {
    const parsed = input.safeParse(data);
    const user = await operator();
    if (!parsed.success || !user?.authorized) return invalid;
    const { password, code, op, id, ...view } = parsed.data;
    const actor = user.id;
    const factor = await command("factor", { actor });
    if (
      typeof factor !== "string" ||
      factor !== process.env.RECOVERY_ADMIN_FACTOR_ID ||
      !(await command("limit", { bucket: "review:" + actor }))
    )
      return invalid;
    const { auth } = isolatedAuth();
    const signIn = await auth.signInWithPassword({
      email: user.email,
      password,
    });
    if (signIn.error) return invalid;
    try {
      if (signIn.data.user.id !== actor) return invalid;
      const proof = await auth.mfa.challengeAndVerify({
        factorId: factor,
        code,
      });
      if (proof.error || proof.data.user.id !== actor) return invalid;
      const principal = { actor, factor };
      let template: string | undefined;
      if (op !== "list") {
        if (!id) return invalid;
        if (op === "issue") {
          const token = "CC2-" + randomToken();
          const minutes = lifetime();
          const email = campus.safeParse(
            await command("issue", {
              ...principal,
              id,
              minutes,
              hash: digest(token),
            }),
          );
          if (!email.success)
            return {
              error: "Cannot issue this credential. Refresh the queue.",
            };
          template = [
            "To: " + email.data,
            "Subject: ChitConnect password recovery",
            "",
            "Open ChitConnect and choose Use temporary credential on Login.",
            "Enter your campus email and this single-use credential within " +
              minutes +
              " minutes.",
            token,
            "Set your new password, then log in. Never share this credential.",
          ].join("\n");
        } else if ((await command(op, { ...principal, id })) !== true) {
          return {
            error: "This request changed or expired. Refresh the queue.",
          };
        }
      }
      const requests = rows.parse(
        await command("list", { ...principal, ...view }),
      );
      return { requests, template };
    } finally {
      await auth.signOut({ scope: "local" });
    }
  } catch {
    return {
      error: "Refresh the queue before retrying. Revoke any lost credential.",
    };
  }
}
