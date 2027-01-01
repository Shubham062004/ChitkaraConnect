import { LiveInbox } from "@/components/live";
import { SignOut } from "./profile/sign-out";
import { current, readInbox, server } from "@/lib/server";
import { inboxSchema } from "@/lib/inbox";
export const dynamic = "force-dynamic";
export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { profile } = await current();
  const { data: settings } = await (await server())
    .from("site_settings")
    .select("maintenance,announcement,stories,new_groups")
    .single();
  if (settings?.maintenance)
    return (
      <main className="p-6">
        <h1>Maintenance in progress</h1>
        <p className="my-5">
          {settings.announcement || "Please check back soon."}
        </p>
        <SignOut />
      </main>
    );
  const { data } = await readInbox();
  return (
    <div className="shell">
      <LiveInbox
        settings={settings ?? undefined}
        me={profile}
        initial={inboxSchema.parse(data ?? [])}
      >
        <main className="screen">
          {settings?.announcement && (
            <aside
              className="my-2 max-h-24 shrink-0 overflow-y-auto rounded-2xl bg-purple-500/15 p-3 text-sm wrap-anywhere"
              role="status"
            >
              {settings.announcement}
            </aside>
          )}
          {children}
        </main>
      </LiveInbox>
    </div>
  );
}
