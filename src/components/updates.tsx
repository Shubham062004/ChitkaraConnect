"use client";
import { useEffect, useState } from "react";
export function Updates() {
  const [next, setNext] = useState<ServiceWorker>();
  useEffect(() => {
    if (
      !("serviceWorker" in navigator) ||
      process.env.NODE_ENV !== "production"
    )
      return;
    let active = true;
    const changed = () => {
      if (active && next) window.location.reload();
    };
    navigator.serviceWorker.addEventListener("controllerchange", changed);
    void navigator.serviceWorker
      .register("/sw.js", { updateViaCache: "none" })
      .then((reg) => {
        if (reg.waiting && active) setNext(reg.waiting);
        reg.onupdatefound = () => {
          const w = reg.installing;
          if (w)
            w.onstatechange = () => {
              if (
                active &&
                w.state === "installed" &&
                navigator.serviceWorker.controller
              )
                setNext(w);
            };
        };
      })
      .catch(() => {});
    return () => {
      active = false;
      navigator.serviceWorker.removeEventListener("controllerchange", changed);
    };
  }, [next]);
  return next ? (
    <button
      className="fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-purple-700 p-4 text-sm"
      onClick={() => next.postMessage("install-update")}
    >
      Update available · Reload
    </button>
  ) : null;
}
