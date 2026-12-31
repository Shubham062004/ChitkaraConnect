import { notFound } from "next/navigation";
import { current } from "@/lib/server";
import { command, recoveryEnabled } from "@/lib/recovery";
import { Queue } from "./queue";

export default async function PasswordRequests() {
  const { profile } = await current();
  if (!recoveryEnabled() || !(await command("factor", { actor: profile.id })))
    notFound();
  return <Queue />;
}
