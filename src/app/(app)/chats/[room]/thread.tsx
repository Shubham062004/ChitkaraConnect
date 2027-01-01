"use client";
import { SendSnap, Snap } from "./snap";
import { HistorySearch } from "./history-search";
import { Attach, Attachment } from "./attachment";
import { browser } from "@/lib/browser";
import { MessageActions } from "./message-actions";
import { Report } from "@/components/report";
import Link from "next/link";
import Image from "next/image";
import { useState, useRef, useEffect } from "react";
import { ArrowLeft, Ellipsis, ImagePlus, Smile, Send, X } from "lucide-react";
import { useInbox } from "@/components/live";
import { Modal } from "@/components/modal";
import { avatar, photo } from "@/lib/schema";
import type { Conversation } from "@/lib/inbox";
import { outbound, closure, type Message } from "@/lib/messages";
import { compress } from "@/lib/photos";
import { Photo } from "./photo";
import { useThread } from "./use-thread";
import { close } from "../actions";
import "./thread.css";

export function Thread({
  me,
  initial,
  history,
  snaps,
}: {
  me: string;
  initial: Conversation;
  history: Message[];
  snaps: boolean;
}) {
  const { room, person } = initial;
  const { rooms, online, prefs, drafts, refresh } = useInbox();
  const latest = rooms.find((c) => c.room === room);
  const wasVisible = useRef(false);
  const [closed, setClosed] = useState(false);
  const {
    messages,
    pending,
    loading,
    older,
    typing,
    offline,
    scroll,
    onScroll,
    signal,
    more,
    receive,
    submit,
  } = useThread(room, history);
  const [parent, setParent] = useState<string>();
  const [text, updateText] = useState(() => drafts.get(room) ?? "");
  function setText(value: string) {
    updateText(value);
    if (value) drafts.set(room, value);
    else drafts.delete(room);
  }
  async function preference(field: "muted" | "archived" | "pinned") {
    setBusy(true);
    try {
      const { error } = await browser()
        .from("chat_preferences")
        .upsert(
          { room, student: me, [field]: !prefs[room]?.[field] },
          { onConflict: "student,room" },
        );
      if (error) throw Error();
      await refresh();
      setMenu(undefined);
    } catch {
      setError("Could not change chat settings.");
      setMenu(undefined);
    } finally {
      setBusy(false);
    }
  }
  const [file, setFile] = useState<File>();
  const [searching, setSearching] = useState(false);
  const [menu, setMenu] = useState<"menu" | "End chat" | "Block">();
  const [emojis, setEmojis] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const visible = latest?.request_status === "accepted";
  // The inbox can lag a newly accepted thread until the next refresh.
  useEffect(() => {
    if (visible) wasVisible.current = true;
    else if (wasVisible.current) {
      const timer = setTimeout(() => setClosed(true), 0);
      return () => clearTimeout(timer);
    }
  }, [visible]);
  async function confirm() {
    setBusy(true);
    try {
      if (await close(closure.parse({ room, block: menu === "Block" }))) {
        window.location.replace("/chats");
        return;
      }
      setError("Could not update this chat.");
    } catch {
      setError("Try again when connected.");
    }
    setBusy(false);
    setMenu(undefined);
  }
  if (closed)
    return (
      <Link className="empty" href="/chats">
        Conversation unavailable · Back to chats
      </Link>
    );
  return (
    <div className="thread">
      <header className="flex gap-2 items-center py-3 border-b border-white/10">
        <Link className="icon" href="/chats" aria-label="Back to chats">
          <ArrowLeft />
        </Link>
        <Image
          alt=""
          src={avatar(person.avatar)}
          unoptimized
          width={43}
          height={43}
          className="rounded-full"
        />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{person.name}</p>
          <p className="text-xs text-purple-300" aria-live="polite">
            {typing ? "Typing…" : online.has(person.id) ? "Online" : "Offline"}
          </p>
        </div>
        <Report kind="profile" target={person.id} />
        <button
          className="icon"
          aria-label="Chat menu"
          onClick={() => setMenu("menu")}
        >
          <Ellipsis />
        </button>
      </header>
      {offline && <p role="alert">Connection interrupted. Reconnecting…</p>}
      <div
        ref={scroll}
        className="min-h-0 flex-1 overflow-auto py-3"
        onScroll={onScroll}
        role="log"
        aria-label="Messages"
      >
        {older && (
          <button
            className="w-full text-sm text-purple-300"
            disabled={loading}
            onClick={more}
          >
            {loading ? "Loading…" : "Earlier messages"}
          </button>
        )}
        {!messages.length && !pending.length && (
          <p className="empty">Say hello to {person.name}!</p>
        )}
        {messages.map((m) => {
          const mine = m.sender === me;
          return (
            <div key={m.id} className={"bubble " + (mine ? "mine" : "")}>
              {m.reply_to && (
                <blockquote className="mb-1 line-clamp-2 border-l-2 border-purple-300 pl-2 text-xs">
                  {messages.find((v) => v.id === m.reply_to)?.body ??
                    "Earlier message or photo"}
                </blockquote>
              )}
              {m.snap_once != null && !m.removed_at ? (
                <Snap item={m} mine={mine} />
              ) : m.attachment && !m.removed_at ? (
                <Attachment item={m} />
              ) : m.image ? (
                <Photo path={m.image} />
              ) : (
                m.body
              )}
              {m.edited_at && !m.removed_at && (
                <span className="text-xs"> · edited</span>
              )}
              {!m.removed_at && m.snap_once == null && (
                <MessageActions
                  item={m}
                  mine={mine}
                  rooms={rooms}
                  reply={() => setParent(m.id)}
                  receive={receive}
                />
              )}
              {!mine && !m.removed_at && (
                <Report kind={m.image ? "photo" : "message"} target={m.id} />
              )}
              <small suppressHydrationWarning>
                {new Date(m.created_at).toLocaleTimeString("en-IN", {
                  hour: "numeric",
                  minute: "2-digit",
                })}
                {mine &&
                  (m.seen_at
                    ? " · Seen"
                    : m.delivered_at
                      ? " · Delivered"
                      : " · Sent")}
              </small>
            </div>
          );
        })}
        {pending.map((m) => (
          <div key={m.id} className="bubble mine">
            {m.file ? <Photo file={m.file} /> : m.body}
            {m.error ? (
              <button
                className="block text-sm"
                onClick={() => submit(outbound.parse(m))}
              >
                {m.error} Retry
              </button>
            ) : (
              <small>Sending…</small>
            )}
          </div>
        ))}
      </div>
      {error && <p role="alert">{error}</p>}
      <>
        {file && (
          <div className="relative w-fit">
            <Photo file={file} />
            <button
              className="icon absolute top-0 right-0 bg-black/70"
              aria-label="Remove photo"
              onClick={() => setFile(undefined)}
            >
              <X />
            </button>
          </div>
        )}
        {emojis && (
          <div className="grid grid-cols-6">
            {Array.from("😀😂🥹😍😅😎🤗🥳😄🤩😆🙃👍🙌🔥💜🎉✨").map((emoji) => (
              <button
                key={emoji}
                className="text-2xl"
                onClick={() => {
                  setText((text + emoji).slice(0, 2000));
                  signal();
                }}
              >
                {emoji}
              </button>
            ))}
          </div>
        )}
        {parent && (
          <button
            className="flex min-h-11 items-center justify-between gap-2 text-xs"
            onClick={() => setParent(undefined)}
          >
            <span className="truncate">
              Reply to {messages.find((v) => v.id === parent)?.body ?? "photo"}
            </span>
            <X size={16} />
          </button>
        )}
        <form
          className="flex items-center gap-1 pt-2"
          onSubmit={(e) => {
            e.preventDefault();
            const item = outbound.safeParse({
              room,
              parent,
              id: crypto.randomUUID(),
              body: file ? undefined : text,
              file,
            });
            if (!item.success) return;
            void submit(item.data);
            setParent(undefined);
            setFile(undefined);
            setText("");
            setEmojis(false);
            setError("");
          }}
        >
          {!file && !text && (
            <Attach
              room={room}
              parent={parent}
              done={(item) => {
                receive([item]);
                setParent(undefined);
                void refresh();
              }}
            />
          )}
          <input
            type="file"
            hidden
            accept="image/jpeg,image/png,image/webp"
            aria-label="Choose photo"
            ref={input}
            onChange={async (e) => {
              const selected = e.target.files?.[0];
              e.target.value = "";
              if (!selected) return;
              const result = photo.safeParse(selected);
              if (!result.success) {
                setError(result.error.issues[0].message);
                return;
              }
              setError("");
              setBusy(true);
              setEmojis(false);
              try {
                setFile(await compress(selected));
              } catch {
                setError("Choose a different photo.");
              } finally {
                setBusy(false);
              }
            }}
          />
          <button
            type="button"
            aria-label="Attach photo"
            className="icon text-purple-300"
            disabled={!!text || busy}
            onClick={() => input.current?.click()}
          >
            <ImagePlus />
          </button>
          <button
            type="button"
            className="icon text-purple-300"
            disabled={!!file}
            aria-label="Emoji"
            onClick={() => setEmojis(!emojis)}
          >
            <Smile />
          </button>
          <input
            className="min-w-0 flex-1 bg-white/10 rounded-full px-4 py-3"
            aria-label="Message"
            maxLength={2000}
            placeholder={file ? "Photo" : "Message"}
            disabled={!!file || busy}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              signal();
            }}
          />
          <button
            className="icon bg-violet-600"
            disabled={busy || (!file && !text.trim())}
            aria-label="Send"
          >
            <Send size={19} />
          </button>
        </form>
      </>
      {searching && (
        <HistorySearch room={room} me={me} close={() => setSearching(false)} />
      )}
      {menu && (
        <Modal label="Chat options" onClose={() => setMenu(undefined)}>
          {menu === "menu" ? (
            <>
              <button
                className="secondary mb-3"
                onClick={() => {
                  setMenu(undefined);
                  setSearching(true);
                }}
              >
                Search and media gallery
              </button>
              {(["pinned", "muted", "archived"] as const).map((k, i) => (
                <button
                  key={k}
                  className="secondary mb-3"
                  disabled={busy}
                  onClick={() => preference(k)}
                >
                  {prefs[room]?.[k]
                    ? ["Unpin", "Unmute", "Unarchive"][i]
                    : ["Pin", "Mute", "Archive"][i]}
                </button>
              ))}
              {snaps && (
                <SendSnap
                  room={room}
                  done={(m) => {
                    receive([m]);
                    setMenu(undefined);
                    void refresh();
                  }}
                />
              )}
              <button className="secondary" onClick={() => setMenu("End chat")}>
                End chat
              </button>
              <button
                className="secondary mt-3 text-rose-300"
                onClick={() => setMenu("Block")}
              >
                Block
              </button>
            </>
          ) : (
            <>
              <h2>
                {menu === "Block" ? "Block" : "End chat with"} {person.name}?
              </h2>
              <p className="my-5 text-zinc-300">
                {menu === "Block"
                  ? "You won’t see each other in discovery or be able to message again."
                  : "This ends the chat and hides the conversation for both of you."}
              </p>
              <button disabled={busy} className="primary" onClick={confirm}>
                {menu}
              </button>
            </>
          )}
          <button className="mt-2" onClick={() => setMenu(undefined)}>
            Cancel
          </button>
        </Modal>
      )}
    </div>
  );
}
