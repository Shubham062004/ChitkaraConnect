"use client";

import { Report } from "@/components/report";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Send } from "lucide-react";
import { browser } from "@/lib/browser";
import {
  type GroupMessage,
  groupMessage,
  groupHistoryLimit,
} from "@/lib/groups";
import { sendGroupMessage } from "../actions";
import "../../chats/[room]/thread.css";

export function GroupChat({
  group,
  me,
  initial,
}: {
  group: string;
  me: string;
  initial: GroupMessage[];
}) {
  const [messages, setMessages] = useState(initial);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [offline, setOffline] = useState(false);
  const [hasEarlier, setHasEarlier] = useState(
    initial.length === groupHistoryLimit,
  );
  const [loading, setLoading] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const previousHeight = useRef<number | null>(null);
  const atEnd = useRef(true);
  const draft = useRef<{ id: string; body: string }>(null);
  const inFlight = useRef(false);
  const receive = useCallback((items: GroupMessage[]) => {
    setMessages((previous) => {
      const byId = new Map(previous.map((item) => [item.id, item]));
      for (const item of items) byId.set(item.id, item);
      return Array.from(byId.values()).sort(
        (a, b) =>
          a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id),
      );
    });
  }, []);

  useEffect(() => {
    const db = browser();
    async function sync() {
      if (document.hidden) return;
      const { data, error } = await db
        .from("group_messages")
        .select("*")
        .eq("group_id", group)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(groupHistoryLimit);
      const result = groupMessage.array().safeParse(data);
      setOffline(!!error || !result.success);
      if (result.success) receive(result.data);
    }
    const stream = db
      .channel("group:" + group)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "group_messages",
          filter: "group_id=eq." + group,
        },
        (payload) => {
          const message = groupMessage.safeParse(payload.new);
          if (message.success) receive([message.data]);
        },
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") void sync();
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT")
          setOffline(true);
      });
    const timer = setInterval(sync, 20000);
    document.addEventListener("visibilitychange", sync);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", sync);
      void db.removeChannel(stream);
    };
  }, [group, receive]);

  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    if (previousHeight.current !== null) {
      el.scrollTop += el.scrollHeight - previousHeight.current;
      previousHeight.current = null;
    } else if (atEnd.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages]);

  async function earlier() {
    const first = messages[0];
    if (!first || loading) return;
    setLoading(true);
    setError("");
    try {
      const { data, error } = await browser()
        .from("group_messages")
        .select("*")
        .eq("group_id", group)
        .or(
          "created_at.lt." +
            first.created_at +
            ",and(created_at.eq." +
            first.created_at +
            ",id.lt." +
            first.id +
            ")",
        )
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(groupHistoryLimit);
      if (error) throw error;
      const items = groupMessage.array().parse(data);
      if (scroller.current)
        previousHeight.current = scroller.current.scrollHeight;
      receive(items);
      setHasEarlier(items.length === groupHistoryLimit);
    } catch {
      setError("Could not load earlier messages. Try again.");
    } finally {
      setLoading(false);
    }
  }

  async function send() {
    const body = text.trim();
    if (!body || inFlight.current) return;
    if (draft.current?.body !== body)
      draft.current = { id: crypto.randomUUID(), body };
    inFlight.current = true;
    setSending(true);
    setError("");
    try {
      const result = await sendGroupMessage({
        group_id: group,
        ...draft.current,
      });
      if (result.error) {
        setError(result.error);
        return;
      }
      atEnd.current = true;
      receive([result.message]);
      setText("");
      draft.current = null;
    } catch {
      setError("Could not send the message. Try again.");
    } finally {
      inFlight.current = false;
      setSending(false);
    }
  }

  return (
    <section
      aria-label="Group chat"
      className="min-h-48 flex flex-1 flex-col gap-2"
    >
      {offline && (
        <p role="status" className="text-sm text-zinc-400">
          Reconnecting…
        </p>
      )}
      <div
        ref={scroller}
        role="log"
        aria-label="Group messages"
        className="min-h-0 flex-1 overflow-y-auto py-2"
        onScroll={(event) => {
          const el = event.currentTarget;
          atEnd.current = el.scrollHeight - el.clientHeight - el.scrollTop < 72;
        }}
      >
        {hasEarlier && (
          <button
            className="w-full text-sm text-violet-300"
            disabled={loading}
            onClick={() => void earlier()}
          >
            {loading ? "Loading…" : "Earlier messages"}
          </button>
        )}
        {!messages.length && <p className="empty">Say hello to the group.</p>}
        {messages.map((message) => {
          const mine = message.sender === me;
          return (
            <div key={message.id} className={mine ? "bubble mine" : "bubble"}>
              {!mine && (
                <p className="mb-1 text-xs font-semibold text-violet-200">
                  {message.sender_name}
                </p>
              )}
              {message.body}
              {!mine && <Report kind="group_message" target={message.id} />}
              <small suppressHydrationWarning>
                {new Date(message.created_at).toLocaleTimeString("en-IN", {
                  hour: "numeric",
                  minute: "2-digit",
                })}
              </small>
            </div>
          );
        })}
      </div>
      {error && (
        <p role="alert" className="text-sm text-rose-300">
          {error}
        </p>
      )}
      <form
        className="flex items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void send();
        }}
      >
        <input
          aria-label="Group message"
          maxLength={2000}
          value={text}
          readOnly={sending}
          onChange={(event) => setText(event.target.value)}
          placeholder="Message group"
          className="min-w-0 flex-1 rounded-full bg-white/10 px-4 py-3"
        />
        <button
          aria-label="Send group message"
          className="icon bg-violet-600"
          disabled={sending || !text.trim()}
        >
          <Send size={18} aria-hidden />
        </button>
      </form>
    </section>
  );
}
