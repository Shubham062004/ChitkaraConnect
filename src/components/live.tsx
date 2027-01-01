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

type Preference = {
  room: string;
  pinned: boolean;
  muted: boolean;
  archived: boolean;
};
type Settings = { stories: boolean; new_groups: boolean };
type Live = {
  settings: Settings;
  prefs: Record<string, Preference>;
  drafts: Map<string, string>;
  me: string;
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
  settings = { stories: true, new_groups: true },
  me,
  initial,
  children,
}: {
  settings?: Settings;
  me: Person;
  initial: Conversation[];
  children: React.ReactNode;
}) {
  const [prefs, setPrefs] = useState<Record<string, Preference>>({});
  const [drafts] = useState(() => new Map<string, string>());
  const [rooms, setRooms] = useState(initial);
  const [online, setOnline] = useState(new Set<string>());
  const [failed, setFailed] = useState(false);
  const generation = useRef(0);
  const path = usePathname();
  const refresh = useCallback(async () => {
    const request = ++generation.current;
    const [{ data, error }, preferences] = await Promise.all([
      browser().rpc("inbox"),
      browser().from("chat_preferences").select("room,pinned,muted,archived"),
    ]);
    if (request !== generation.current) return;
    const result = inboxSchema.safeParse(data);
    setFailed(!!error || !result.success);
    if (!result.success) return;
    if (preferences.data)
      setPrefs(Object.fromEntries(preferences.data.map((p) => [p.room, p])));
    for (const id of drafts.keys())
      if (!result.data.some((r) => r.room === id)) drafts.delete(id);
    setRooms(result.data);
  }, [drafts]);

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
        { event: "UPDATE", schema: "public", table: "messages" },
        refresh,
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages" },
        update,
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "chat_preferences" },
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
    <Context.Provider
      value={{
        settings,
        prefs,
        drafts,
        me: me.id,
        rooms,
        online,
        refresh,
        failed,
      }}
    >
      {children}
      <Navigation
        unread={rooms.reduce(
          (n, c) =>
            n +
            (prefs[c.room]?.muted || prefs[c.room]?.archived ? 0 : c.unread) +
            Number(c.request_status === "pending" && c.starter !== me.id),
          0,
        )}
      />
    </Context.Provider>
  );
}
