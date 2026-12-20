export const dynamic = "force-dynamic";
import { Navigation } from "@/components/navigation";
import { current } from "@/lib/server";
export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await current();
  return (
    <div className="shell">
      <main className="screen">{children}</main>
      <Navigation />
    </div>
  );
}
