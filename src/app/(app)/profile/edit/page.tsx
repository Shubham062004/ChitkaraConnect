import { current } from "@/lib/server";
import { AccountForm } from "@/components/account-form";
export default async function EditProfile() {
  const { profile, email } = await current();
  return <AccountForm mode="edit" profile={profile} email={email} />;
}
