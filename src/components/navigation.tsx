"use client";
import { useEffect, useState } from "react";
import { browser } from "@/lib/browser";
import {
  Bell,
  Compass,
  MessagesSquare,
  UsersRound,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const tabs = [
  ["Discover", Compass],
  ["Chats", MessagesSquare],
  ["Groups", UsersRound],
  ["Alerts", Bell],
  ["Profile", UserRound],
] as const;
export function Navigation({ unread = 0 }: { unread?: number }) {
  const path = usePathname();
  const [count, setCount] = useState(0);
  useEffect(() => {
    let active = true;
    const db = browser();
    async function load() {
      const { count } = await db
        .from("notifications")
        .select("id", { head: true, count: "exact" })
        .eq("seen", false);
      if (active && count !== null) setCount(count);
    }
    const channel = db
      .channel("personal-alerts")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "notifications" },
        load,
      )
      .subscribe();
    void load();
    const poll = setInterval(load, 60000);
    return () => {
      active = false;
      clearInterval(poll);
      void db.removeChannel(channel);
    };
  }, [path]);
  if (path.startsWith("/chats/")) return null;
  return (
    <nav aria-label="Main">
      {tabs.map(([name, Icon]) => {
        const href = "/" + name.toLowerCase();
        return (
          <Link
            key={name}
            href={href}
            aria-current={
              path === href || path.startsWith(href + "/") ? "page" : undefined
            }
          >
            <span className="relative">
              <Icon size={23} aria-hidden />
              {name === "Alerts" && count > 0 && (
                <b
                  className="badge absolute -right-4 -top-1"
                  role="status"
                  aria-label={count + " unread alerts"}
                >
                  {Math.min(99, count)}
                </b>
              )}
              {name === "Chats" && unread > 0 && (
                <b
                  className="badge absolute -right-4 -top-1"
                  aria-label={unread + " unread"}
                >
                  {Math.min(unread, 99)}
                </b>
              )}
            </span>
            {name}
          </Link>
        );
      })}
    </nav>
  );
}
