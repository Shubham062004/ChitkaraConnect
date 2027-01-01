import { GroupImage, ChangePicture } from "../group-image";
import { Members } from "./members";
import { Report } from "@/components/report";
import { redirect } from "next/navigation";
import { current, server } from "@/lib/server";
import Link from "next/link";
import { ArrowLeft, Check } from "lucide-react";
import {
  campusGroup,
  membership,
  groupMessage,
  groupHistoryLimit,
} from "@/lib/groups";
import { GroupAvatar, MemberCount } from "../group-info";
import { GroupChat } from "./group-chat";
import "../groups.css";

export default async function GroupDetails({
  params,
}: PageProps<"/groups/[id]">) {
  const { id } = await params;
  if (!membership.safeParse(id).success) redirect("/groups");
  const { profile } = await current();
  const db = await server();
  const { data, error } = await db
    .from("group_directory")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error("Could not load this group.");
  if (!data?.joined_at) redirect("/groups");
  const group = campusGroup.parse(data);
  const history = await db
    .from("group_messages")
    .select("*")
    .eq("group_id", id)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(groupHistoryLimit);
  if (history.error) throw new Error("Could not load group messages.");
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <header>
        <Link
          className="inline-flex min-h-11 items-center gap-2 font-semibold"
          href="/groups"
        >
          <ArrowLeft size={20} aria-hidden />
          Groups
        </Link>
        <span className="flex items-center gap-1 text-sm text-purple-300">
          <Check size={16} aria-hidden />
          <Members group={group} />
        </span>
      </header>
      {group.cover && <GroupImage path={group.cover} cover />}
      <article className="flex shrink-0 items-start gap-3 rounded-2xl border border-white/10 bg-violet-500/10 p-3">
        <GroupAvatar group={group} />
        <div className="min-w-0 wrap-anywhere">
          <h1 className="text-lg">{group.name}</h1>
          <MemberCount count={group.member_count} />
          {(group.owner || group.moderator) && <ChangePicture group={id} />}
          <Report kind="group" target={id} />
          {group.description && (
            <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-zinc-300">
              {group.description}
            </p>
          )}
        </div>
      </article>
      <GroupChat
        key={id}
        group={id}
        manager={!!(group.owner || group.moderator)}
        me={profile.id}
        initial={groupMessage.array().parse(history.data).reverse()}
      />
    </div>
  );
}
