"use client";

import Link from "next/link";
import { LogoutButton } from "./sign-out";
import { useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ChevronRight,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  PauseCircle,
  Trash2,
} from "lucide-react";
import { deactivateAccount, deleteAccount } from "@/app/auth";
import { Modal } from "@/components/modal";

export function AccountSettings() {
  const [action, setAction] = useState<"deactivate" | "delete" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const deleting = action === "delete";
  const title = deleting ? "Delete account" : "Deactivate account";

  function open(next: "deactivate" | "delete") {
    setError("");
    setShowPassword(false);
    setAction(next);
  }

  function close() {
    if (busy) return;
    setAction(null);
    setError("");
    setShowPassword(false);
  }

  return (
    <section aria-label="Account settings" className="my-3">
      <p className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
        Account
      </p>
      <div className="rounded-2xl border border-white/10 [&>:first-child]:rounded-t-2xl [&>:last-child]:rounded-b-2xl bg-[#171326]/90 divide-y divide-white/10">
        <Link
          href="/profile/password"
          className="flex w-full items-center gap-3 px-3.5 py-3 text-left transition hover:bg-white/[0.04]"
        >
          <span
            className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-purple-500/15 text-purple-300"
            aria-hidden
          >
            <KeyRound size={19} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-zinc-100">
              Change password
            </span>
            <span className="block text-xs text-zinc-400">
              Set a new password
            </span>
          </span>
          <ChevronRight
            size={18}
            className="shrink-0 text-zinc-500"
            aria-hidden
          />
        </Link>
        <LogoutButton accountRow />
        <LogoutButton accountRow everywhere />
        <button
          type="button"
          onClick={() => open("deactivate")}
          className="flex w-full items-center gap-3 px-3.5 py-3 text-left transition hover:bg-white/[0.04]"
        >
          <span
            className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-500/15 text-amber-300"
            aria-hidden
          >
            <PauseCircle size={19} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-zinc-100">
              Deactivate account
            </span>
            <span className="block text-xs text-zinc-400">
              Hide your profile and chats until you log back in
            </span>
          </span>
          <ChevronRight
            size={18}
            className="shrink-0 text-zinc-500"
            aria-hidden
          />
        </button>

        <button
          type="button"
          onClick={() => open("delete")}
          className="flex w-full items-center gap-3 px-3.5 py-3 text-left transition hover:bg-rose-500/[0.06]"
        >
          <span
            className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-rose-500/15 text-rose-300"
            aria-hidden
          >
            <Trash2 size={19} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-rose-300">
              Delete account
            </span>
            <span className="block text-xs text-zinc-400">
              Permanently remove your profile, photos and chats
            </span>
          </span>
          <ChevronRight
            size={18}
            className="shrink-0 text-rose-400/60"
            aria-hidden
          />
        </button>
      </div>

      {action && (
        <Modal label={title} onClose={close}>
          <div className="mb-3 flex justify-center">
            <span
              className={
                deleting
                  ? "grid h-12 w-12 place-items-center rounded-2xl border border-rose-500/30 bg-rose-500/15 text-rose-300"
                  : "grid h-12 w-12 place-items-center rounded-2xl border border-amber-500/30 bg-amber-500/15 text-amber-300"
              }
              aria-hidden
            >
              {deleting ? (
                <AlertTriangle size={22} />
              ) : (
                <PauseCircle size={22} />
              )}
            </span>
          </div>
          <h2 className="text-xl font-bold">{title}</h2>
          <p className="mt-2 mb-4 text-sm leading-relaxed text-zinc-300">
            {deleting
              ? "This permanently removes your account, profile, uploaded photos and conversations. This action cannot be undone."
              : "Your profile and conversations will be hidden and you’ll be signed out of all devices. Log back in anytime to reactivate."}
          </p>
          <form
            method="post"
            className="grid gap-3 text-left"
            onSubmit={async (event) => {
              event.preventDefault();
              if (busy) return;
              const fields = new FormData(event.currentTarget);
              setBusy(true);
              setError("");
              try {
                const problem = deleting
                  ? await deleteAccount(
                      fields.get("confirmation"),
                      fields.get("password"),
                    )
                  : await deactivateAccount();
                if (!problem) {
                  window.location.replace("/");
                  return;
                }
                setError(problem);
              } catch {
                setError("Connection failed. Try again.");
              } finally {
                setBusy(false);
              }
            }}
          >
            {deleting && (
              <>
                <label className="grid gap-1.5 text-sm font-medium text-zinc-200">
                  Current password
                  <span className="relative block">
                    <input
                      className="w-full rounded-xl border border-white/15 bg-black/30 px-3.5 py-3 pr-12 text-base font-normal text-white placeholder:text-zinc-500 focus:border-rose-400/70 focus:outline-none focus:ring-2 focus:ring-rose-500/25"
                      type={showPassword ? "text" : "password"}
                      name="password"
                      autoComplete="current-password"
                      placeholder="Enter your password"
                      required
                      minLength={8}
                      maxLength={128}
                      onChange={() => setError("")}
                    />
                    <button
                      type="button"
                      className="icon absolute inset-y-0 right-1 my-auto text-zinc-400 hover:text-zinc-200"
                      aria-label={
                        showPassword ? "Hide password" : "Show password"
                      }
                      onClick={() => setShowPassword((prev) => !prev)}
                    >
                      {showPassword ? (
                        <EyeOff size={18} aria-hidden />
                      ) : (
                        <Eye size={18} aria-hidden />
                      )}
                    </button>
                  </span>
                </label>
                <label className="grid gap-1.5 text-sm font-medium text-zinc-200">
                  <span>
                    Type <span className="font-mono text-rose-300">DELETE</span>{" "}
                    to confirm
                  </span>
                  <input
                    className="w-full rounded-xl border border-white/15 bg-black/30 px-3.5 py-3 text-base font-normal text-white placeholder:text-zinc-500 focus:border-rose-400/70 focus:outline-none focus:ring-2 focus:ring-rose-500/25"
                    name="confirmation"
                    autoComplete="off"
                    placeholder="DELETE"
                    required
                    pattern="DELETE"
                    onChange={() => setError("")}
                  />
                </label>
              </>
            )}
            {error && (
              <p
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-rose-400/30 bg-rose-500/10 px-3 py-2.5 text-sm text-rose-200"
              >
                <AlertCircle
                  size={16}
                  className="mt-0.5 shrink-0"
                  aria-hidden
                />
                <span>{error}</span>
              </p>
            )}
            <button
              disabled={busy}
              className={
                deleting
                  ? "mt-1 flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-rose-600 px-4 py-3 font-semibold text-white shadow-lg shadow-rose-950/50 transition hover:bg-rose-500"
                  : "primary mt-1"
              }
            >
              {busy ? (
                <>
                  <Loader2 size={18} className="animate-spin" aria-hidden />
                  Please wait…
                </>
              ) : (
                title
              )}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={close}
              className="secondary"
            >
              Cancel
            </button>
          </form>
        </Modal>
      )}
    </section>
  );
}
