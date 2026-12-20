"use client";
import { Compass, MessagesSquare, UsersRound, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const tabs = [
  ["Discover", Compass],
  ["Chats", MessagesSquare],
  ["Groups", UsersRound],
  ["Profile", UserRound],
] as const;
export function Navigation({ unread = 0 }: { unread?: number }) {
  const path = usePathname();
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
