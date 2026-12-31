"use client";
import Link from "next/link";
import { useActionState } from "react";
import { requestPassword } from "./actions";
import "@/components/form.css";

export function RequestForm() {
  const [message, submit, busy] = useActionState(
    (_: string, form: FormData) => requestPassword(form),
    "",
  );
  return (
    <main className="account max-w-md mx-auto">
      <h1>Forgot password?</h1>
      <form action={submit}>
        <p className="text-zinc-400">
          Request help from a campus admin. Your current password will keep
          working.
        </p>
        <label>
          University email
          <input
            name="email"
            type="email"
            autoComplete="email"
            required
            maxLength={254}
            placeholder="you@chitkara.edu.in"
          />
        </label>
        <div hidden>
          <input name="website" autoComplete="off" tabIndex={-1} />
        </div>
        <p role="status">{message}</p>
        <button disabled={busy} className="primary">
          {busy ? "Requesting…" : "Request password help"}
        </button>
        <Link href="/login" className="secondary">
          Back to Login
        </Link>
      </form>
    </main>
  );
}
