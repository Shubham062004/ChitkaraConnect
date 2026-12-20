import { AccountForm } from "@/components/account-form";
import { account } from "@/lib/server";
import { redirect } from "next/navigation";
export default async function Signup() {
  const user = await account();
  if (user?.profile) redirect("/discover");
  return <AccountForm mode="signup" email={user?.email} />;
}
