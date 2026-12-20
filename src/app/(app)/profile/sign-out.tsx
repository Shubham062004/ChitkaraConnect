"use client";
import { LogOut } from "lucide-react";
import { useState } from "react";
import { logout } from "@/app/auth";
export function SignOut() {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <button
      disabled={busy}
      className="flex items-center justify-center gap-2 my-2 text-sm text-rose-300"
      onClick={async () => {
        setBusy(true);
        try {
          if (!(await logout())) {
            window.location.replace("/login");
            return;
          }
        } catch {}
        setFailed(true);
        setBusy(false);
      }}
    >
      <LogOut size={18} />
      {busy ? "Logging out…" : failed ? "Logout failed · Retry" : "Log out"}
    </button>
  );
}
