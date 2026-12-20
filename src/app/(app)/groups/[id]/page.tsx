import { redirect } from "next/navigation";
import { current, server } from "@/lib/server";
import Link from "next/link";
import { ArrowLeft, Check } from "lucide-react";
import { campusGroup, membership } from "@/lib/groups";
import { GroupAvatar, MemberCount } from "../group-info";
import "../groups.css";

export default async function GroupDetails({
  params,
}: PageProps<"/groups/[id]">) {
  const { id } = await params;
  if (!membership.safeParse(id).success) redirect("/groups");
  await current();
  const db = await server();
  const { data, error } = await db
    .from("group_directory")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error("Could not load this group.");
  if (!data?.joined_at) redirect("/groups");
  const group = campusGroup.parse(data);
  return (
    <>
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
          Joined
        </span>
      </header>
      <article className="group-details wrap-anywhere">
        <GroupAvatar group={group} />
        <h1>{group.name}</h1>
        <MemberCount count={group.member_count} />
        <section>
          <h2>About this group</h2>
          <p className="mt-2 whitespace-pre-wrap text-[15px] leading-relaxed text-zinc-300">
            {group.description || "No description yet."}
          </p>
        </section>
      </article>
    </>
  );
}
