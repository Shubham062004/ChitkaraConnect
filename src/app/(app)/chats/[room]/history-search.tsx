"use client";
import { useRef, useState } from "react";
import { browser } from "@/lib/browser";
import { message, type Message } from "@/lib/messages";
import { Modal } from "@/components/modal";
import { Photo } from "./photo";
import { Attachment } from "./attachment";
import { Report } from "@/components/report";

export function HistorySearch({
  room,
  me,
  close,
}: {
  room: string;
  me: string;
  close: () => void;
}) {
  const [results, setResults] = useState<Message[]>([]);
  const [term, setTerm] = useState("");
  const [gallery, setGallery] = useState(false);
  const [status, setStatus] = useState<
    "busy" | "more" | "done" | "failed" | "initial"
  >("initial");
  const query = useRef("");
  const busy = status === "busy";
  async function run(media: boolean, more = false) {
    if (busy) return;
    setStatus("busy");
    setGallery(media);
    if (!more) {
      setResults([]);
      query.current = term.trim();
    }
    try {
      const offset = more ? results.length : 0;
      let q = browser()
        .from("messages")
        .select("*")
        .eq("conversation_id", room)
        .is("removed_at", null);
      if (media) q = q.or("image.not.is.null,attachment.not.is.null");
      else
        q = q.ilike(
          "body",
          "%" + query.current.replace(/[\\%_]/g, "\\$&") + "%",
        );
      const { data, error } = await q
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(offset, offset + 20);
      if (error) throw Error();
      const rows = message.array().parse(data);
      setResults((old) => [...(more ? old : []), ...rows.slice(0, 20)]);
      setStatus(rows.length > 20 ? "more" : "done");
    } catch {
      setStatus("failed");
    }
  }
  return (
    <Modal label="Chat history" onClose={close}>
      <h2 className="text-lg font-bold">Chat history</h2>
      <form
        className="my-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void run(false);
        }}
      >
        <input
          className="min-w-0 flex-1 rounded-xl bg-white/10 p-3"
          aria-label="Search messages"
          placeholder="Search messages"
          value={term}
          maxLength={120}
          onChange={(e) => setTerm(e.target.value)}
          required
        />
        <button
          className="rounded-xl bg-purple-700 p-2"
          disabled={busy || !term.trim()}
        >
          Search
        </button>
      </form>
      <button
        className="min-h-11 text-purple-200"
        onClick={() => run(true)}
        disabled={busy}
      >
        Media and documents
      </button>
      <div className="max-h-[48dvh] space-y-2 overflow-auto text-left">
        {results.map((m) => (
          <article
            className="rounded-xl bg-white/5 p-3 text-sm wrap-anywhere"
            key={m.id}
          >
            <p className="mb-2 text-xs text-purple-200">
              {m.sender === me ? "You" : "Received"} ·{" "}
              {new Date(m.created_at).toLocaleString()}
            </p>
            {m.image ? (
              <Photo path={m.image} />
            ) : m.attachment ? (
              <Attachment item={m} />
            ) : (
              m.body
            )}
            {m.sender !== me && (
              <Report kind={m.image ? "photo" : "message"} target={m.id} />
            )}
          </article>
        ))}
        {status === "more" && (
          <button
            className="w-full p-3 text-purple-200"
            onClick={() => run(gallery, true)}
          >
            Earlier results
          </button>
        )}
      </div>
      <p role="status">
        {busy
          ? "Loading…"
          : status === "failed"
            ? "Could not load history. Try again."
            : status === "done" && !results.length
              ? "No results."
              : ""}
      </p>
      <button className="px-4 py-3" onClick={close}>
        Close
      </button>
    </Modal>
  );
}
