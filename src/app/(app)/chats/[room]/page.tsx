import { z } from "zod";
import { redirect } from "next/navigation";
import { current, readInbox, server } from "@/lib/server";
import { inboxSchema } from "@/lib/inbox";
import { message, limit } from "@/lib/messages";
import { Thread } from "./thread";

export default async function Room({ params }: PageProps<"/chats/[room]">) {
  const { room } = await params;
  if (!z.uuid().safeParse(room).success) redirect("/chats");
  const { profile } = await current();
  const db = await server();
  const [inbox, history] = await Promise.all([
    readInbox(),
    db
      .from("messages")
      .select("*")
      .eq("conversation_id", room)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(limit),
  ]);
  if (inbox.error || history.error) throw new Error("Could not open chat.");
  const active = inboxSchema.parse(inbox.data).find((c) => c.room === room);
  if (!active || active.request_status !== "accepted")
    redirect("/chats?tab=requests");
  return (
    <Thread
      key={room}
      snaps={
        process.env.SNAP_EXPIRY_CONFIGURED === "true" ||
        process.env.NEXT_PUBLIC_SUPABASE_URL ===
          "https://aljwiuwlqrglxwlxvocz.supabase.co"
      }
      me={profile.id}
      initial={active}
      history={message.array().parse(history.data).reverse()}
    />
  );
}
