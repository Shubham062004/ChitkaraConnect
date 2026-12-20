import { redirect } from "next/navigation";
import { account } from "@/lib/server";
import { AccountForm } from "@/components/account-form";
import { SignOut } from "../(app)/profile/sign-out";
export default async function Onboarding() {
  const user = await account();
  if (!user) redirect("/login");
  if (user.profile) redirect("/discover");
  return (
    <main>
      <AccountForm mode="onboarding" />
      <div className="flex justify-center">
        <SignOut />
      </div>
    </main>
  );
}
