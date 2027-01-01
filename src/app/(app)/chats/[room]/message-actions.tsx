"use client";
import { upload } from "./attachment";
import { useState } from "react";
import { Ellipsis } from "lucide-react";
import { browser } from "@/lib/browser";
import { message, type Message } from "@/lib/messages";
import type { Conversation } from "@/lib/inbox";
import { Modal } from "@/components/modal";
import { send } from "../actions";

export function MessageActions({
  item,
  mine,
  rooms,
  reply,
  receive,
}: {
  item: Message;
  mine: boolean;
  rooms: Conversation[];
  reply: () => void;
  receive: (items: Message[]) => void;
}) {
  const [mode, setMode] = useState<
    "menu" | "edit" | "remove" | "forward" | null
  >(null);
  const [error, setError] = useState(false),
    [busy, setBusy] = useState(false);
  async function attempt(fn: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError(false);
    try {
      await fn();
      setMode(null);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  function act(action: string, value = "") {
    return attempt(async () => {
      const { data, error } = await browser().rpc("message_action", {
        p_id: item.id,
        p_action: action,
        p_value: value,
      });
      if (error) throw Error();
      receive([message.parse(data)]);
    });
  }
  const destinations = rooms.filter(
    (r) => r.room !== item.conversation_id && r.request_status === "accepted",
  );
  const style = "min-h-11 px-3 rounded-xl bg-white/10 text-sm";
  return (
    <>
      <button
        className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1 px-2 align-middle"
        aria-label="Message actions"
        onClick={() => {
          setMode("menu");
          setError(false);
        }}
      >
        <Ellipsis size={17} />
        {Object.values(item.reactions ?? {}).join("")}
      </button>
      {mode && (
        <Modal
          label="Message actions"
          onClose={() => {
            if (!busy) setMode(null);
          }}
        >
          <fieldset disabled={busy} className="space-y-3">
            <h2 className="text-lg font-semibold">
              {mode === "menu"
                ? "Message actions"
                : mode === "edit"
                  ? "Edit message"
                  : mode === "forward"
                    ? "Forward to"
                    : "Remove for everyone?"}
            </h2>
            {mode === "menu" && (
              <>
                <div className="flex flex-wrap justify-center">
                  {["❤️", "👍", "😂", "😮", "😢", "🙏"].map((v) => (
                    <button
                      key={v}
                      className="size-11 text-xl"
                      onClick={() => act("react", v)}
                    >
                      {v}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    className={style}
                    onClick={() => {
                      reply();
                      setMode(null);
                    }}
                  >
                    Reply
                  </button>
                  {item.body && (
                    <button
                      className={style}
                      onClick={() =>
                        attempt(() => navigator.clipboard.writeText(item.body!))
                      }
                    >
                      Copy
                    </button>
                  )}
                  <button className={style} onClick={() => setMode("forward")}>
                    Forward
                  </button>
                  {mine && !item.attachment && item.body && (
                    <button className={style} onClick={() => setMode("edit")}>
                      Edit
                    </button>
                  )}
                  {mine && (
                    <button
                      className={style + " text-rose-300"}
                      onClick={() => setMode("remove")}
                    >
                      Remove
                    </button>
                  )}
                </div>
              </>
            )}
            {mode === "edit" && (
              <form
                className="space-y-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  void act(
                    "edit",
                    String(new FormData(e.currentTarget).get("body")),
                  );
                }}
              >
                <textarea
                  aria-label="Message"
                  className="w-full rounded-xl bg-black/30 p-3"
                  name="body"
                  required
                  defaultValue={item.body ?? ""}
                  maxLength={2000}
                />
                <button className={style}>Save</button>
              </form>
            )}
            {mode === "remove" && (
              <button
                className={style + " text-rose-300"}
                onClick={() => act("remove")}
              >
                Confirm removal
              </button>
            )}
            {mode === "forward" && (
              <div className="grid max-h-[45dvh] gap-2 overflow-auto">
                {!destinations.length && <p>No other accepted chats.</p>}
                {destinations.map((r) => (
                  <button
                    className={style}
                    key={r.room}
                    onClick={() =>
                      attempt(async () => {
                        if (item.attachment) {
                          const { data } = await browser()
                            .storage.from("chat-files")
                            .download(item.attachment);
                          if (!data) throw Error();
                          await upload(
                            r.room,
                            new File([data], item.body ?? "Attachment", {
                              type: data.type,
                            }),
                            crypto.randomUUID(),
                          );
                          return;
                        }
                        let file: File | undefined;
                        if (item.image) {
                          const { data } = await browser()
                            .storage.from("chat-images")
                            .download(item.image);
                          if (!data) throw Error();
                          file = new File([data], "photo.jpg", {
                            type: "image/jpeg",
                          });
                        }
                        const result = await send({
                          room: r.room,
                          id: crypto.randomUUID(),
                          body: item.body ?? undefined,
                          file,
                        });
                        if (!result.message) throw Error();
                      })
                    }
                  >
                    Send to {r.person.name}
                  </button>
                ))}
              </div>
            )}
            {error && (
              <p role="alert">Unable to complete that action. Try again.</p>
            )}
            <button className="min-h-11 px-3" onClick={() => setMode(null)}>
              Cancel
            </button>
          </fieldset>
        </Modal>
      )}
    </>
  );
}
