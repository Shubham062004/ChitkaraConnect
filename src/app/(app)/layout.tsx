import { LiveInbox } from "@/components/live";
import { current, server } from "@/lib/server";
import { inboxSchema } from "@/lib/inbox";
export const dynamic = "force-dynamic";
export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { profile } = await current();
  const { data } = await (await server()).rpc("inbox");
  return (
    <div className="shell">
      <LiveInbox me={profile} initial={inboxSchema.parse(data ?? [])}>
        <main className="screen">{children}</main>
      </LiveInbox>
    </div>
  );
}
