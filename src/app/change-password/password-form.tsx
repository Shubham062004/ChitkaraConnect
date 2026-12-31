"use client";
import { useActionState } from "react";
import { changePassword } from "@/app/auth";
import { completeRecovery } from "./actions";

export function PasswordForm({ normal = false }: { normal?: boolean }) {
  const [error, submit, pending] = useActionState(
    (_: string, form: FormData) =>
      normal ? changePassword(form) : completeRecovery(form),
    "",
  );
  return (
    <form action={submit}>
      <p className="text-zinc-400">
        Use at least 12 characters. Log in again after saving.
      </p>
      {normal && (
        <label>
          Current password
          <input
            name="current"
            type="password"
            autoComplete="current-password"
            required
            minLength={8}
            maxLength={128}
          />
        </label>
      )}
      <label>
        New password
        <input
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={12}
          maxLength={72}
        />
      </label>
      <label>
        Confirm new password
        <input
          name="confirm"
          type="password"
          autoComplete="new-password"
          required
          minLength={12}
          maxLength={72}
        />
      </label>
      <p role="alert">{error}</p>
      <button className="primary" disabled={pending}>
        {pending ? "Saving…" : "Save password"}
      </button>
    </form>
  );
}
