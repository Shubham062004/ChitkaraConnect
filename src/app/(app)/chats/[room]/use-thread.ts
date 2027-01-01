import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { browser } from "@/lib/browser";
import { useInbox } from "@/components/live";
import {
  message,
  merge,
  limit,
  type Message,
  type Outbound,
} from "@/lib/messages";
import { send } from "../actions";

type Pending = Outbound & { error?: string };
export function useThread(room: string, history: Message[]) {
  const { refresh } = useInbox();
  const [messages, setMessages] = useState(history);
  const [pending, setPending] = useState<Pending[]>([]);
  const [older, setOlder] = useState(history.length === limit);
  const [loading, setLoading] = useState(false);
  const [typing, setTyping] = useState(false);
  const [offline, setOffline] = useState(false);
  const channel = useRef<RealtimeChannel | null>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const height = useRef<number | null>(null);
  const atEnd = useRef(true);
  const lastSignal = useRef(0);
  const receive = useCallback((items: Message[]) => {
    setMessages((old) => merge(old, items));
    setPending((old) =>
      old.filter((item) => !items.some((m) => m.id === item.id)),
    );
  }, []);
  useEffect(() => {
    const db = browser();
    let timer: ReturnType<typeof setTimeout>;
    const ack = async () => {
      if (document.hidden) return;
      await db.rpc("acknowledge", { p_open: room });
      await refresh();
    };
    const sync = async () => {
      if (document.hidden) return;
      const { data, error } = await db
        .from("messages")
        .select("*")
        .eq("conversation_id", room)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(limit);
      setOffline(!!error);
      if (data) {
        receive(message.array().parse(data));
        await ack();
      }
    };
    const updates = db
      .channel("history:" + room)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "messages",
          filter: "conversation_id=eq." + room,
        },
        (payload) => {
          const item = message.safeParse(payload.new);
          if (item.success) {
            receive([item.data]);
            if (payload.eventType === "INSERT") void ack();
          }
        },
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") void sync();
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT")
          setOffline(true);
      });
    const signals = db
      .channel(room, { config: { private: true } })
      .on("broadcast", { event: "typing" }, () => {
        setTyping(true);
        clearTimeout(timer);
        timer = setTimeout(() => setTyping(false), 2200);
      })
      .subscribe();
    channel.current = signals;
    void sync();
    const poll = setInterval(sync, 20000);
    document.addEventListener("visibilitychange", sync);
    return () => {
      clearInterval(poll);
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", sync);
      void db.removeChannel(signals);
      void db.removeChannel(updates);
    };
  }, [room, refresh, receive]);

  useLayoutEffect(() => {
    const el = scroll.current;
    if (!el) return;
    if (height.current !== null) {
      el.scrollTop += el.scrollHeight - height.current;
      height.current = null;
    } else if (atEnd.current) el.scrollTop = el.scrollHeight;
  }, [messages, pending]);

  async function more() {
    if (loading || !older || !messages.length) return;
    setLoading(true);
    const { data, error } = await browser()
      .from("messages")
      .select("*")
      .eq("conversation_id", room)
      .lt("created_at", messages[0].created_at)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(limit);
    if (data) {
      height.current = scroll.current?.scrollHeight ?? null;
      setOlder(data.length === limit);
      receive(message.array().parse(data));
    } else if (error) setOffline(true);
    setLoading(false);
  }
  async function submit(item: Outbound) {
    atEnd.current = true;
    setPending((old) => [
      ...old.filter((v) => v.id !== item.id),
      { ...item, error: undefined },
    ]);
    try {
      const response = await send(item);
      if (response.message) {
        receive([response.message]);
        await refresh();
        return;
      }
      const error = response.error;
      setPending((old) =>
        old.map((v) => (v.id === item.id ? { ...v, error } : v)),
      );
    } catch {
      setPending((old) =>
        old.map((v) =>
          v.id === item.id ? { ...v, error: "Send failed." } : v,
        ),
      );
    }
  }
  function signal() {
    if (Date.now() - lastSignal.current < 1000) return;
    lastSignal.current = Date.now();
    void channel.current?.send({
      type: "broadcast",
      event: "typing",
      payload: {},
    });
  }
  function onScroll() {
    const el = scroll.current!;
    atEnd.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    if (el.scrollTop < 40) void more();
  }
  return {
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
  };
}
