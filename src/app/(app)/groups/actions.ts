"use server";
import { revalidatePath } from "next/cache";
import { server, current } from "@/lib/server";
import { groupInput, membership, groupMessage, groupPost } from "@/lib/groups";

export async function createGroup(input: unknown) {
  const fields = groupInput.safeParse(input);
  if (!fields.success) return fields.error.issues[0].message;
  await current();
  const { error } = await (await server())
    .from("campus_groups")
    .insert(fields.data);
  if (error)
    return error.code === "23505"
      ? "A group with this name already exists."
      : "Could not create the group. Try again.";
  revalidatePath("/groups");
}

export async function joinGroup(input: unknown, cancel = false) {
  const id = membership.safeParse(input);
  if (!id.success) return "Invalid group.";
  await current();
  const { error } = await (
    await server()
  ).rpc("group_action", {
    p_group: id.data,
    p_action: cancel ? "leave" : "join",
  });
  if (error)
    return error.message.includes("full")
      ? "This group is full."
      : "This group is unavailable.";
  revalidatePath("/groups");
}

export async function sendGroupMessage(input: unknown) {
  const parsed = groupPost.safeParse(input);
  if (!parsed.success)
    return { error: "Enter a message of up to 2000 characters." } as const;
  const { profile } = await current();
  const db = await server();
  const { data, error } = await db
    .from("group_messages")
    .insert(parsed.data)
    .select("*")
    .single();
  if (error?.code === "23505") {
    const existing = await db
      .from("group_messages")
      .select("*")
      .eq("id", parsed.data.id)
      .eq("group_id", parsed.data.group_id)
      .eq("sender", profile.id)
      .maybeSingle();
    const message = groupMessage.safeParse(existing.data);
    if (message.success && message.data.body === parsed.data.body)
      return { message: message.data } as const;
  }
  if (error)
    return {
      error:
        error.code === "P0001"
          ? "Wait a few seconds before sending again."
          : "Could not send the message. Try again.",
    } as const;
  return { message: groupMessage.parse(data) } as const;
}
