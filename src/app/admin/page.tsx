import { notFound } from "next/navigation";
import { account, server } from "@/lib/server";
import { SignOut } from "@/app/(app)/profile/sign-out";
import { PasswordForm } from "@/components/password-form";
import "@/components/form.css";

export default async function Admin() {
  const user = await account();
  if (!user?.isAdmin) notFound();
  const { data, error } = await (await server())
    .from("admin_dashboard")
    .select("id")
    .eq("id", user.id)
    .maybeSingle();
  if (error || data?.id !== user.id) notFound();
  return (
    <main className="account mx-auto w-full max-w-md px-5 py-10">
      <p className="text-sm font-semibold text-purple-300">ChitConnect</p>
      <h1 className="mb-6 text-3xl font-bold">Administration</h1>
      <section className="rounded-3xl border border-white/10 bg-[#171326] p-5">
        <h2 className="font-semibold">Administrator account</h2>
        <p className="my-2 break-all text-sm text-zinc-300">{user.email}</p>
        <details>
          <summary className="cursor-pointer py-4 text-purple-300">
            Change password
          </summary>
          <PasswordForm />
        </details>
        <SignOut />
      </section>
    </main>
  );
}
