"use client";
import { WebPush } from "./push";
import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { browser } from "@/lib/browser";
import { useInbox } from "@/components/live";
const categories = [
  "request",
  "message",
  "group",
  "story",
  "security",
] as const;
type Category = (typeof categories)[number];
type Notice = {
  id: string;
  category: Category;
  title: string;
  link: string;
  created_at: string;
  seen: boolean;
};
export default function Alerts() {
  const { me } = useInbox();
  const [limit, setLimit] = useState(40);
  const [items, setItems] = useState<Notice[]>([]);
  const [enabled, setEnabled] = useState<Partial<Record<Category, boolean>>>(
    {},
  );
  const [status, setStatus] = useState("");
  const load = useCallback(async () => {
    const db = browser();
    const [alerts, prefs] = await Promise.all([
      db
        .from("notifications")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(limit),
      db.from("notification_settings").select("*").maybeSingle(),
    ]);
    if (alerts.error || prefs.error)
      return setStatus("Could not load notifications.");
    setItems(alerts.data);
    setEnabled(prefs.data ?? {});
    setStatus("");
  }, [limit]);
  useEffect(() => {
    const db = browser();
    const channel = db
      .channel("notice-list")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "notifications" },
        load,
      )
      .subscribe();
    const timer = setTimeout(load, 0);
    return () => {
      clearTimeout(timer);
      void db.removeChannel(channel);
    };
  }, [load]);
  async function mark(id?: string) {
    let query = browser()
      .from("notifications")
      .update({ seen: true })
      .eq("recipient", me)
      .eq("seen", false);
    if (id) query = query.eq("id", id);
    const { error } = await query;
    if (error) setStatus("Could not mark as read.");
    else await load();
  }
  return (
    <>
      <header>
        <h1>Alerts</h1>
        <button
          onClick={() => mark()}
          className="min-h-11 text-sm text-purple-200"
        >
          Mark all read
        </button>
      </header>
      <details className="mb-3 rounded-xl bg-white/5 p-3">
        <summary className="cursor-pointer py-2">
          Notification preferences
        </summary>
        {categories.map((k) => (
          <label
            key={k}
            className="flex min-h-11 items-center justify-between capitalize"
          >
            {k}
            <input
              type="checkbox"
              checked={enabled[k] !== false}
              onChange={async (e) => {
                const { error } = await browser()
                  .from("notification_settings")
                  .upsert(
                    { student: me, [k]: e.target.checked },
                    { onConflict: "student" },
                  );
                if (error) setStatus("Could not save preferences.");
                else await load();
              }}
            />
          </label>
        ))}
      </details>
      <WebPush />
      {status && <p role="alert">{status}</p>}
      {!items.length && !status && <p className="empty">No alerts yet.</p>}
      {items.map((n) => (
        <Link
          key={n.id}
          className={
            "mb-2 block rounded-xl border border-white/10 p-4 " +
            (n.seen ? "text-zinc-400" : "bg-violet-500/15 font-semibold")
          }
          onClick={() => void mark(n.id)}
          href={n.link}
        >
          {n.title}
          <span className="mt-1 block text-xs font-normal">
            {new Date(n.created_at).toLocaleString()}
          </span>
        </Link>
      ))}
      {items.length === limit && limit < 1000 && (
        <button className="p-3" onClick={() => setLimit(limit + 40)}>
          Older alerts
        </button>
      )}
    </>
  );
}
