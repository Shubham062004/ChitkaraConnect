"use client";

import { useState, useTransition } from "react";
import { EyeOff } from "lucide-react";
import { setDiscoveryPaused } from "./privacy";

export function DiscoverySetting({ paused }: { paused: boolean }) {
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);
  return (
    <section aria-label="Discovery privacy" className="mt-3">
      <button
        type="button"
        role="switch"
        aria-checked={paused}
        disabled={pending}
        aria-label="Pause discovery"
        aria-describedby="discovery-help"
        className="flex min-h-14 w-full items-center gap-3 rounded-2xl border border-white/10 bg-[#171326] px-3.5 py-3 text-left disabled:opacity-70"
        onClick={() =>
          start(async () => {
            setFailed(false);
            try {
              setFailed(!(await setDiscoveryPaused(!paused)));
            } catch {
              setFailed(true);
            }
          })
        }
      >
        <EyeOff className="shrink-0 text-purple-300" aria-hidden size={21} />
        <span className="flex-1">
          <span className="block text-sm font-semibold">Pause discovery</span>
          <span id="discovery-help" className="block text-xs text-zinc-400">
            Hide your card and stop swiping. Keep your chats and groups.
          </span>
        </span>
        <span
          aria-hidden
          className={`flex h-6 w-11 shrink-0 rounded-full p-1 ${paused ? "justify-end bg-purple-500" : "bg-zinc-600"}`}
        >
          <span className="size-4 rounded-full bg-white" />
        </span>
      </button>
      {failed && (
        <p role="alert" className="mt-2 text-sm text-rose-300">
          Couldn’t save your preference. Please retry.
        </p>
      )}
    </section>
  );
}
