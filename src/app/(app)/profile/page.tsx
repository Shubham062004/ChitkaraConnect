import { ExportData } from "@/components/export-data";
import { Report } from "@/components/report";
import { current, server } from "@/lib/server";
import { z } from "zod";
import { Blocked } from "./blocked";
import { Card } from "@/components/card";
import Link from "next/link";
import { PencilLine } from "lucide-react";
import { DiscoverySetting } from "./discovery-setting";
import { AccountSettings } from "./account-settings";
async function BlockList() {
  const { data, error } = await (await server()).rpc("my_blocks");
  const rows = z
    .array(z.object({ user_id: z.uuid(), display_name: z.string().nullable() }))
    .safeParse(data);
  if (error || !rows.success)
    return (
      <p role="alert" className="text-sm text-rose-300">
        Couldn’t load blocked accounts. Refresh to retry.
      </p>
    );
  return <Blocked people={rows.data} />;
}

export default async function Profile() {
  const { profile, discoveryPaused, restriction } = await current();
  if (restriction)
    return (
      <>
        <header>
          <h1>Account restricted</h1>
        </header>
        <section className="space-y-3 rounded-2xl border border-white/10 bg-violet-500/10 p-4">
          <h2 className="font-semibold">
            {restriction === "infinity"
              ? "Account banned"
              : "Suspended until " +
                new Date(restriction).toLocaleString("en-IN", {
                  timeZone: "Asia/Kolkata",
                }) +
                " IST"}
          </h2>
          <p className="text-sm text-zinc-300">
            Discovery, chats and groups are unavailable. You can request a
            review or manage your account here.
          </p>
          <Report kind="appeal" target={profile.id} />
        </section>
        <Link href="/policies" className="py-3 text-sm text-purple-300">
          Privacy, terms and guidelines
        </Link>
        <ExportData />
        <AccountSettings />
      </>
    );
  return (
    <>
      <header>
        <h1>Profile</h1>
        <Link
          href="/profile/edit"
          className="inline-flex items-center gap-2 min-h-11 px-3 rounded-2xl text-sm text-purple-300 bg-purple-500/10"
        >
          <PencilLine size={16} /> Edit profile
        </Link>
      </header>
      <div className="flex-1 min-h-[360px]">
        <Card person={profile} />
      </div>
      {discoveryPaused !== null && (
        <DiscoverySetting paused={discoveryPaused} />
      )}
      {discoveryPaused !== null && <BlockList />}
      <Link href="/policies" className="py-3 text-sm text-purple-300">
        Privacy, terms and guidelines
      </Link>
      <ExportData />
      <AccountSettings />
      <footer className="pb-2 text-center text-xs text-zinc-400 px-3">
        ChitConnect is an independent student community, not an official
        Chitkara University product.
      </footer>
    </>
  );
}
