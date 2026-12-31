import { current } from "@/lib/server";
import { Card } from "@/components/card";
import Link from "next/link";
import { PencilLine } from "lucide-react";
import { SignOut } from "./sign-out";
import { AccountSettings } from "./account-settings";
export default async function Profile() {
  const { profile } = await current();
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
      <div className="mt-2">
        <SignOut />
      </div>
      <Link href="/profile/password" className="secondary">
        Change password
      </Link>
      <AccountSettings />
      <footer className="pb-2 text-center text-xs text-zinc-400 px-3">
        ChitConnect is an independent student community, not an official
        Chitkara University product.
      </footer>
    </>
  );
}
