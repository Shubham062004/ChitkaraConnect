"use client";
import { ChevronRight, LogOut, MonitorOff } from "lucide-react";
import { useState } from "react";
import { logout } from "@/app/auth";
export function SignOut() {
  return (
    <div className="flex flex-wrap justify-evenly gap-2">
      <LogoutButton />
      <LogoutButton everywhere />
    </div>
  );
}

export function LogoutButton({
  everywhere = false,
  accountRow = false,
}: {
  everywhere?: boolean;
  accountRow?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const label = everywhere ? "Log out from all devices" : "Log out";
  const status = busy
    ? "Logging out…"
    : failed
      ? "Logout failed · Retry"
      : label;
  const Icon = everywhere ? MonitorOff : LogOut;
  return (
    <button
      type="button"
      disabled={busy}
      className={
        accountRow
          ? "flex w-full items-center gap-3 px-3.5 py-3 text-left transition hover:bg-white/[0.04]"
          : "flex items-center justify-center gap-2 my-2 text-sm text-rose-300"
      }
      onClick={async () => {
        setBusy(true);
        try {
          if (!(await logout(everywhere))) {
            window.location.replace("/");
            return;
          }
        } catch {}
        setFailed(true);
        setBusy(false);
      }}
    >
      {accountRow ? (
        <>
          <span
            className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-purple-500/15 text-purple-300"
            aria-hidden
          >
            <Icon size={19} />
          </span>
          <span className="min-w-0 flex-1">
            <span
              className="block text-sm font-semibold text-zinc-100"
              aria-live="polite"
            >
              {status}
            </span>
            <span className="block text-xs text-zinc-400">
              {everywhere
                ? "End all your sessions"
                : "End your session on this device"}
            </span>
          </span>
          <ChevronRight
            size={18}
            className="shrink-0 text-zinc-500"
            aria-hidden
          />
        </>
      ) : (
        <>
          <Icon size={18} aria-hidden />
          {status}
        </>
      )}
    </button>
  );
}
