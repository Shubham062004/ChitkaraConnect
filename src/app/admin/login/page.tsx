import { notFound, redirect } from "next/navigation";
import { enabled, operator } from "@/lib/operator";
import { PasswordForm } from "@/app/change-password/password-form";
import { SignOut } from "@/app/(app)/profile/sign-out";
import { Authenticator } from "./authenticator";
import "@/components/form.css";

export default async function AdminLogin() {
  const user = await operator();
  if (!user) notFound();
  if (user.authorized) redirect("/admin/password-requests");
  return (
    <main className="account">
      <h1>Recovery administrator</h1>
      {user.state === "initial" ? (
        <>
          <p className="mb-4">
            Replace your initial password before setting up your authenticator.
          </p>
          <PasswordForm normal />
        </>
      ) : user.canEnroll || (enabled() && user.state === "locked") ? (
        <Authenticator enroll={user.canEnroll} />
      ) : (
        <p role="status">
          Recovery is disabled. Your administrator must finish the ownership and
          authenticator checks before granting access.
        </p>
      )}
      <SignOut />
    </main>
  );
}
