"use client";
import { LogOut } from "lucide-react";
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

function LogoutButton({ everywhere = false }: { everywhere?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <button
      disabled={busy}
      className="flex items-center justify-center gap-2 my-2 text-sm text-rose-300"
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
      <LogOut size={18} />
      {busy ? "Logging out…" : failed ? "Logout failed · Retry" : everywhere ? "Log out all devices" : "Log out"}
    </button>
  );
}
