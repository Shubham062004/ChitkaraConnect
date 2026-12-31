import { notFound } from "next/navigation";
import { operator } from "@/lib/operator";
import { command, recoveryEnabled } from "@/lib/recovery";
import { Queue } from "./queue";

export default async function PasswordRequests() {
  const user = await operator();
  if (
    !recoveryEnabled() ||
    !user?.authorized ||
    (await command("factor", { actor: user.id })) !==
      process.env.RECOVERY_ADMIN_FACTOR_ID
  )
    notFound();
  return <Queue />;
}
