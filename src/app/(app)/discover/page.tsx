import { current } from "@/lib/server";
import Link from "next/link";
import { Deck } from "./deck";
export default async function Discover() {
  const { profile, discoveryPaused } = await current();
  if (discoveryPaused)
    return (
      <section className="m-auto max-w-xs space-y-4 text-center">
        <h1 className="text-2xl font-bold">Discovery is paused</h1>
        <p className="text-sm text-zinc-300">
          Your card is hidden from new discovery rounds. You can still use chats
          and groups.
        </p>
        <Link href="/profile" className="secondary">
          Manage discovery
        </Link>
      </section>
    );
  return <Deck me={profile} />;
}
