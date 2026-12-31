import { cookies } from "next/headers";
import { resetCookie } from "@/lib/access";
import { command, digest, recoveryEnabled } from "@/lib/recovery";
import { cancelRecovery } from "./actions";
import { PasswordForm } from "./password-form";
import "@/components/form.css";

export default async function ChangePassword() {
  const token = (await cookies()).get(resetCookie)?.value;
  const valid =
    token &&
    recoveryEnabled() &&
    (await command("valid", { hash: digest(token) }).catch(() => false)) ===
      true;
  return (
    <main className="account mx-auto max-w-md">
      <h1>Set a new password</h1>
      {valid ? (
        <PasswordForm />
      ) : (
        <p role="alert">
          Your recovery session is unavailable. Start again from Login.
        </p>
      )}
      <form action={cancelRecovery} className="mt-4">
        <button className="secondary">Cancel and return to Login</button>
      </form>
    </main>
  );
}
