import { GroupImage } from "./group-image";
import { UsersRound } from "lucide-react";
import type { CampusGroup } from "@/lib/groups";

const colors = [
  "#8454dd",
  "#bd438a",
  "#237b92",
  "#a95624",
  "#267964",
  "#535cbd",
];
export function GroupAvatar({ group }: { group: CampusGroup }) {
  if (group.photo) return <GroupImage path={group.photo} />;
  const initials = group.name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => Array.from(word)[0])
    .join("")
    .toUpperCase();
  return (
    <span
      className="group-avatar"
      aria-hidden
      style={{
        backgroundColor:
          colors[parseInt(group.id.slice(0, 4), 16) % colors.length],
      }}
    >
      {initials}
    </span>
  );
}

export function MemberCount({ count }: { count: number }) {
  return (
    <span className="mt-1 flex gap-1 items-center text-xs text-zinc-400">
      <UsersRound size={14} aria-hidden />
      {count} {count === 1 ? "member" : "members"}
    </span>
  );
}
