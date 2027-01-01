import { Dashboard } from "./dashboard";
import { Review } from "./review";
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
  const queue = await (await server())
    .from("safety_cases")
    .select("id,kind,evidence,reason,created_at,subject")
    .is("outcome", null)
    .order("created_at")
    .limit(30);
  return (
    <main className="account mx-auto w-full max-w-md px-5 py-10">
      <p className="text-sm font-semibold text-purple-300">ChitConnect</p>
      <h1 className="mb-6 text-3xl font-bold">Administration</h1>
      <Dashboard />
      <section className="mb-6 space-y-3">
        <h2 className="text-xl font-semibold">Reports and appeals</h2>
        {queue.error ? (
          <p role="alert">Unable to load cases. Refresh to retry.</p>
        ) : queue.data?.length ? (
          queue.data.map((item) => <Review key={item.id} item={item} />)
        ) : (
          <p className="text-sm text-zinc-400">No pending cases.</p>
        )}
      </section>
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
