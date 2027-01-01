"use client";
import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Photo } from "@/app/(app)/chats/[room]/photo";
import { avatar } from "@/lib/schema";
import { browser } from "@/lib/browser";
import { Modal } from "@/components/modal";

type CaseItem = {
  id: string;
  kind: string;
  evidence: string | null;
  reason: string;
  created_at: string;
  subject: string | null;
};
const labels = {
  dismiss: "Dismiss",
  restore: "Restore account",
  ban: "Ban account",
  suspend: "Suspend for 7 days",
  hide_group: "Hide group",
};
type Decision = keyof typeof labels;
export function Review({ item }: { item: CaseItem }) {
  const [choice, setChoice] = useState<Decision | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [resolved, setResolved] = useState(false);
  const router = useRouter();
  if (resolved) return <p role="status">Decision recorded.</p>;
  const decisions: Decision[] = ["dismiss"];
  if (item.kind === "group") decisions.push("hide_group");
  else if (item.subject) {
    if (item.kind === "appeal") decisions.push("restore");
    else decisions.push("suspend", "ban");
  }
  async function confirm() {
    if (!choice || busy) return;
    setBusy(true);
    try {
      const result = await browser().rpc("decide_case", {
        p_case: item.id,
        p_action: choice,
      });
      if (result.error || result.data !== true) {
        setError(true);
        return;
      }
      setResolved(true);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
      setChoice(null);
      router.refresh();
    }
  }
  return (
    <article className="space-y-3 rounded-2xl border border-white/10 bg-white/5 p-4 text-sm wrap-anywhere">
      <h3 className="font-bold capitalize text-purple-200">
        {item.kind.replace("_", " ")} ·{" "}
        {new Date(item.created_at).toLocaleDateString("en-IN", {
          timeZone: "Asia/Kolkata",
        })}
      </h3>
      {item.subject && (
        <p className="text-xs text-zinc-400">Account {item.subject}</p>
      )}
      {item.evidence && (
        <details>
          <summary className="cursor-pointer py-2">View reported item</summary>
          {item.kind === "avatar" ? (
            <Image
              unoptimized
              width={180}
              height={180}
              alt="Reported profile photo"
              src={avatar(item.evidence)}
            />
          ) : item.kind === "photo" ? (
            <Photo path={item.evidence} />
          ) : (
            <blockquote className="whitespace-pre-wrap rounded-xl bg-black/25 p-3">
              {item.evidence}
            </blockquote>
          )}
        </details>
      )}
      <p className="whitespace-pre-wrap">{item.reason}</p>
      <div className="flex flex-wrap gap-2">
        {decisions.map((d) => (
          <button
            className="rounded-xl bg-purple-500/20 px-3 py-3 font-semibold"
            key={d}
            onClick={() => {
              setError(false);
              setChoice(d);
            }}
          >
            {labels[d]}
          </button>
        ))}
      </div>
      {error && (
        <p role="alert">
          Decision unavailable. Check the latest queue and try again.
        </p>
      )}
      {choice && (
        <Modal
          label="Confirm decision"
          onClose={() => {
            if (!busy) setChoice(null);
          }}
        >
          <h2 className="font-semibold">{labels[choice]}?</h2>
          <p className="my-4 text-sm">This resolves the case immediately.</p>
          <button
            className="p-3"
            disabled={busy}
            onClick={() => setChoice(null)}
          >
            Cancel
          </button>
          <button
            className="rounded-xl bg-purple-700 p-3"
            disabled={busy}
            onClick={confirm}
          >
            Confirm
          </button>
        </Modal>
      )}
    </article>
  );
}
