import Link from "next/link";
import { current } from "@/lib/server";
import { PasswordForm } from "@/app/change-password/password-form";
import "@/components/form.css";

export default async function ProfilePassword() {
  await current();
  return (
    <section className="account">
      <h1>Change password</h1>
      <PasswordForm normal />
      <Link className="secondary mt-4" href="/profile">
        Cancel
      </Link>
    </section>
  );
}
