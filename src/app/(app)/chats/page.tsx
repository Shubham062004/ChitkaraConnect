"use client";
import { useState } from "react";
import { useInbox } from "@/components/live";
import { avatar } from "@/lib/schema";
import Link from "next/link";
import Image from "next/image";
import type { Conversation } from "@/lib/inbox";

function activeChat(c: Conversation) {
  return c.preview !== null && (c.replied || c.matched);
}

export default function Chats() {
  const [messages, setMessages] = useState(true);
  const { rooms, online, refresh, failed } = useInbox();
  const list = rooms.filter((c) => activeChat(c) === messages);
  return (
    <>
      <header>
        <h1>Chats</h1>
      </header>
      <div className="flex rounded-2xl bg-white/5 p-1 mb-3">
        {["Messages", "Requests"].map((name, i) => {
          const selected = messages === (i === 0);
          const unread = rooms
            .filter((c) => activeChat(c) === (i === 0))
            .reduce((sum, c) => sum + c.unread, 0);
          return (
            <button
              key={name}
              aria-pressed={selected}
              onClick={() => setMessages(!i)}
              className={
                "flex-1 rounded-xl text-sm font-semibold " +
                (selected ? "bg-violet-600" : "text-zinc-400")
              }
            >
              {name} {unread || ""}
            </button>
          );
        })}
      </div>
      {failed && (
        <button onClick={refresh} className="text-rose-300">
          Could not refresh · Retry
        </button>
      )}
      {!list.length && (
        <p className="empty">
          {messages
            ? "Your conversations will appear here."
            : "Message requests will appear here."}
        </p>
      )}
      {list.map((c) => (
        <Link
          className="flex gap-3 items-center py-4 border-b border-white/10"
          href={"/chats/" + c.room}
          key={c.room}
        >
          <div className="relative shrink-0">
            <Image
              width={55}
              height={55}
              alt=""
              className="rounded-full"
              src={avatar(c.person.avatar)}
              unoptimized
            />
            {online.has(c.person.id) && (
              <span
                className="absolute bottom-0 right-0 size-3.5 bg-emerald-400 rounded-full border-2 border-[#0d0b18]"
                aria-label="Online"
              />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-semibold truncate">{c.person.name}</p>
            <p className="text-sm truncate text-zinc-400">
              {c.preview || "Send a message"}
            </p>
          </div>
          <div className="grid justify-items-end gap-1">
            <time className="text-xs text-zinc-400" suppressHydrationWarning>
              {new Date(c.activity).toLocaleString("en-IN", {
                month: "short",
                day: "numeric",
                hour: "numeric",
                minute: "2-digit",
              })}
            </time>
            {!!c.unread && <span className="badge">{c.unread}</span>}
          </div>
        </Link>
      ))}
    </>
  );
}
