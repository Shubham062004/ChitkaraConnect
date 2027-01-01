"use client";
import { useState } from "react";
import { Flag } from "lucide-react";
import { Modal } from "./modal";
import { browser } from "@/lib/browser";

type Kind =
  | "message"
  | "photo"
  | "profile"
  | "group_message"
  | "group"
  | "appeal";
export function Report({ kind, target }: { kind: Kind; target: string }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const appeal = kind === "appeal";
  const title = appeal
    ? "Appeal restriction"
    : "Report " + kind.replace("_", " ");
  return (
    <>
      <button
        type="button"
        title={title}
        aria-label={title}
        className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-xl p-2 text-purple-200 hover:bg-purple-400/15"
        onClick={() => {
          setStatus("");
          setOpen(true);
        }}
      >
        <Flag size={16} aria-hidden />
        {appeal && title}
      </button>
      {open && (
        <Modal
          label={title}
          onClose={() => {
            if (!busy) setOpen(false);
          }}
        >
          <h2 className="font-bold text-lg">{title}</h2>
          {status === "sent" ? (
            <p role="status" className="my-4">
              Sent for administrator review.
            </p>
          ) : (
            <form
              className="space-y-3 text-left text-sm"
              onSubmit={async (e) => {
                e.preventDefault();
                const fields = new FormData(e.currentTarget);
                const reason = String(fields.get("reason")).trim();
                if (reason.length < 3)
                  return setStatus("Please add a few more details.");
                setBusy(true);
                setStatus("");
                try {
                  const { error } = await browser().rpc("submit_case", {
                    p_kind: fields.get("kind") ?? kind,
                    p_target: target,
                    p_reason: reason,
                  });
                  setStatus(
                    !error
                      ? "sent"
                      : error.code === "23505"
                        ? "Already awaiting review."
                        : error.message.includes("limit")
                          ? "Hourly report limit reached. Try again later."
                          : "Unable to send. Check availability and try again.",
                  );
                } catch {
                  setStatus("Connection interrupted. Try again.");
                } finally {
                  setBusy(false);
                }
              }}
            >
              <p className="my-3 text-zinc-300">
                {appeal
                  ? "Explain why the restriction should be lifted."
                  : "An administrator will see this item and your explanation. The person you report won’t see your report."}
              </p>
              {kind === "profile" && (
                <select
                  aria-label="What are you reporting?"
                  className="w-full rounded-xl bg-zinc-900 p-3"
                  name="kind"
                >
                  <option value="profile">Profile</option>
                  <option value="avatar">Profile photo</option>
                </select>
              )}
              <label className="block">
                What happened?
                <textarea
                  required
                  name="reason"
                  minLength={3}
                  maxLength={500}
                  rows={4}
                  className="mt-2 w-full rounded-xl border border-white/20 p-3"
                />
              </label>
              {status && <p role="alert">{status}</p>}
              <button
                disabled={busy}
                className="w-full rounded-xl bg-purple-700 p-3 font-semibold"
              >
                {busy ? "Sending…" : "Send for review"}
              </button>
            </form>
          )}
          <button
            type="button"
            disabled={busy}
            className="p-3"
            onClick={() => setOpen(false)}
          >
            Close
          </button>
        </Modal>
      )}
    </>
  );
}
