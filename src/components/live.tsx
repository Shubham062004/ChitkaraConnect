"use client";
import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
} from "react";
import { usePathname } from "next/navigation";
import { browser } from "@/lib/browser";
import type { Person } from "@/lib/schema";
import { type Conversation, inboxSchema } from "@/lib/inbox";
import { Navigation } from "./navigation";
import { Celebrate } from "./celebrate";

type Live = {
  rooms: Conversation[];
  online: Set<string>;
  refresh: () => Promise<void>;
  failed: boolean;
};
const Context = createContext<Live | null>(null);
export function useInbox() {
  return useContext(Context)!;
}

export function LiveInbox({
  me,
  initial,
  children,
}: {
  me: Person;
  initial: Conversation[];
  children: React.ReactNode;
}) {
  const [rooms, setRooms] = useState(initial);
  const previous = useRef(initial);
  const [online, setOnline] = useState(new Set<string>());
  const [failed, setFailed] = useState(false);
  const [match, setMatch] = useState<Conversation>();
  const generation = useRef(0);
  const path = usePathname();
  const refresh = useCallback(async () => {
    const request = ++generation.current;
    const { data, error } = await browser().rpc("inbox");
    if (request !== generation.current) return;
    const result = inboxSchema.safeParse(data);
    setFailed(!!error || !result.success);
    if (!result.success) return;
    const incoming = result.data.find(
      (c) =>
        c.matched &&
        c.starter === me.id &&
        previous.current.some((old) => old.room === c.room && !old.matched),
    );
    if (incoming) setMatch(incoming);
    previous.current = result.data;
    setRooms(result.data);
  }, [me.id]);

  useEffect(() => {
    const db = browser();
    const update = async () => {
      if (document.hidden) return;
      await db.rpc("acknowledge", { p_open: null });
      await refresh();
    };
    const channel = db
      .channel("inbox:" + me.id)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "conversations" },
        update,
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages" },
        update,
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") void update();
      });
    const presence = db.channel("campus", {
      config: { private: true, presence: { key: me.id } },
    });
    presence
      .on("presence", { event: "sync" }, () =>
        setOnline(new Set(Object.keys(presence.presenceState()))),
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED" && !document.hidden)
          void presence.track({ active: true });
      });
    const focus = () => {
      if (document.hidden) void presence.untrack();
      else {
        void presence.track({ active: true });
        void update();
      }
    };
    document.addEventListener("visibilitychange", focus);
    const clock = setInterval(update, 20000);
    return () => {
      clearInterval(clock);
      document.removeEventListener("visibilitychange", focus);
      void db.removeChannel(channel);
      void db.removeChannel(presence);
    };
  }, [me.id, refresh]);
  useEffect(() => {
    const timer = setTimeout(refresh, 0);
    return () => clearTimeout(timer);
  }, [path, refresh]);
  return (
    <Context.Provider value={{ rooms, online, refresh, failed }}>
      {children}
      <Navigation unread={rooms.reduce((n, c) => n + c.unread, 0)} />
      {match && (
        <Celebrate
          me={me}
          other={match.person}
          room={match.room}
          close={() => setMatch(undefined)}
        />
      )}
    </Context.Provider>
  );
}
