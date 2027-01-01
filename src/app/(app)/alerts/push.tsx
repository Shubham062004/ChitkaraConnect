"use client";
import { useState } from "react";
import { browser } from "@/lib/browser";
export function WebPush() {
  const [status, setStatus] = useState(""),
    [busy, setBusy] = useState(false);
  async function change(enabled: boolean) {
    if (
      !("PushManager" in window) ||
      !("serviceWorker" in navigator) ||
      !("Notification" in window)
    )
      return setStatus(
        "Web push is unavailable here. Try installing the app first.",
      );
    setBusy(true);
    try {
      if (enabled && (await Notification.requestPermission()) !== "granted")
        return setStatus("Allow notifications in your browser first.");
      const reg = await navigator.serviceWorker.getRegistration("/");
      if (!reg?.active) throw Error();
      const db = browser();
      let sub = await reg.pushManager.getSubscription();
      if (enabled && !sub) {
        const { data, error } = await db.functions.invoke("web-push", {
          body: { subscribe: true },
        });
        if (error || !data.publicKey) throw Error();
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: data.publicKey,
        });
      }
      if (sub) {
        const result = await db.rpc("save_push_device", {
          p_device: sub.toJSON(),
          p_enable: enabled,
        });
        if (!enabled || !result.data) await sub.unsubscribe();
        if (enabled && !result.data) throw Error();
      }
      setStatus(
        enabled ? "Enabled on this browser." : "Disabled on this browser.",
      );
    } catch {
      setStatus("Could not change notifications. Reload to retry.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="my-3 rounded-xl border border-white/10 p-3 text-sm">
      <h2 className="font-semibold">Browser notifications</h2>
      <p className="text-zinc-400">
        Generic alerts can appear after logout. Disable on shared devices.
      </p>
      <button
        className="min-h-11 px-3 text-purple-200"
        disabled={busy}
        onClick={() => change(true)}
      >
        Enable
      </button>
      <button
        className="min-h-11 px-3"
        disabled={busy}
        onClick={() => change(false)}
      >
        Disable
      </button>
      <p role="status">{status}</p>
    </section>
  );
}
