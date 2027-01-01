"use client";

import { useInbox } from "@/components/live";
import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ChevronRight,
  LoaderCircle,
  Plus,
  Shuffle,
  UsersRound,
  X,
} from "lucide-react";
import { Modal } from "@/components/modal";
import { groupInput, membership, type CampusGroup } from "@/lib/groups";
import { createGroup, joinGroup } from "./actions";
import { GroupAvatar, MemberCount } from "./group-info";
import "./groups.css";

function Summary({ group }: { group: CampusGroup }) {
  return (
    <>
      <GroupAvatar group={group} />
      <div className="flex-1 min-w-0 wrap-anywhere">
        <h3 className="font-semibold text-[15px] leading-snug">{group.name}</h3>
        <MemberCount count={group.member_count} />
        <p className="mt-1 text-xs text-purple-200">
          {group.category} · {group.approval_required ? "Private" : "Public"} ·{" "}
          {group.capacity} max
        </p>
        {group.description && (
          <p
            className={
              "mt-2 text-[13px] text-zinc-300" +
              (group.joined_at ? " line-clamp-2" : "")
            }
          >
            {group.description}
          </p>
        )}
      </div>
    </>
  );
}

export function Directory({
  joined,
  available,
}: {
  joined: CampusGroup[];
  available: CampusGroup[];
}) {
  const { settings } = useInbox();
  const [search, setSearch] = useState("");
  const matches = (g: CampusGroup) =>
    [g.name, g.category, g.description]
      .join(" ")
      .toLowerCase()
      .includes(search.trim().toLowerCase());
  joined = joined.filter(matches);
  available = available.filter(
    (g) => g.membership_state !== "banned" && matches(g),
  );
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [shuffling, startShuffle] = useTransition();
  const heading = useRef<HTMLElement>(null);
  const router = useRouter();
  const disabled = !!busy || shuffling;
  function close() {
    setOpen(false);
    setError("");
  }
  async function submit(group?: CampusGroup, form?: FormData) {
    if (disabled) return;
    const fields = groupInput.safeParse(form ? Object.fromEntries(form) : null);
    if (!group && !fields.success) {
      setError(fields.error.issues[0].message);
      return;
    }
    setBusy(group?.id ?? "create");
    setError("");
    setNotice("");
    try {
      const problem = group
        ? await joinGroup(
            membership.parse(group.id),
            group.membership_state === "requested",
          )
        : await createGroup(fields.data);
      if (problem) {
        setError(problem);
        return;
      }
      setNotice(
        group
          ? group.membership_state === "requested"
            ? "Request cancelled."
            : group.approval_required && group.membership_state !== "invited"
              ? "Request sent."
              : "Joined " + group.name
          : "Created " + fields.data?.name,
      );
      close();
      heading.current?.scrollIntoView({ block: "start" });
    } catch {
      setError("Could not connect. Please try again.");
    } finally {
      setBusy("");
    }
  }
  return (
    <>
      <header ref={heading}>
        <h1>Groups</h1>
        <button
          hidden={!settings.new_groups}
          className="new-group"
          disabled={disabled}
          onClick={() => {
            setError("");
            setOpen(true);
          }}
        >
          <Plus size={18} />
          New group
        </button>
      </header>
      <div className="groups-directory">
        <input
          className="mb-3 min-h-11 w-full rounded-xl bg-white/10 px-4"
          type="search"
          aria-label="Search groups"
          placeholder="Search groups or categories"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {notice && (
          <p
            role="status"
            className="mb-3 text-sm text-purple-300 wrap-anywhere"
          >
            {notice}
          </p>
        )}
        {!open && error && <p role="alert">{error}</p>}
        <section aria-labelledby="joined">
          <h2 id="joined">
            Joined groups <span>{joined.length}</span>
          </h2>
          {joined.map((g) => (
            <Link
              key={g.id}
              className="group-row joined"
              href={"/groups/" + g.id}
            >
              <Summary group={g} />
              <ChevronRight
                className="self-center shrink-0 text-purple-300"
                size={19}
              />
            </Link>
          ))}
          {!joined.length && (
            <div className="groups-intro">
              <div className="group-symbol">
                <UsersRound size={25} />
              </div>
              <p>Groups you join or create will appear here.</p>
            </div>
          )}
        </section>
        <section aria-labelledby="explore">
          <div className="flex items-center justify-between">
            <h2 id="explore">
              Explore groups <span>{available.length}</span>
            </h2>
            {available.length > 1 && (
              <button
                className="icon text-purple-300"
                aria-label="Shuffle groups"
                disabled={disabled}
                onClick={() => startShuffle(() => router.refresh())}
              >
                {shuffling ? (
                  <LoaderCircle className="animate-spin" size={18} />
                ) : (
                  <Shuffle size={18} />
                )}
              </button>
            )}
          </div>
          {available.map((g) => (
            <article key={g.id} className="group-row">
              <Summary group={g} />
              <button
                className="join-group"
                aria-label={
                  (g.membership_state === "requested"
                    ? "Cancel request to "
                    : g.membership_state === "invited"
                      ? "Accept invitation to "
                      : g.approval_required
                        ? "Request to join "
                        : "Join ") + g.name
                }
                onClick={() => submit(g)}
                disabled={disabled}
              >
                {busy === g.id ? (
                  <LoaderCircle size={18} className="animate-spin" />
                ) : g.membership_state === "requested" ? (
                  "Cancel"
                ) : g.membership_state === "invited" ? (
                  "Accept invite"
                ) : g.approval_required ? (
                  "Request"
                ) : (
                  "Join"
                )}
              </button>
            </article>
          ))}
          {!available.length && (
            <div className="groups-empty">
              {joined.length ? (
                <p>You’ve joined every group.</p>
              ) : (
                <>
                  <p>No groups yet.</p>
                  <button
                    disabled={disabled || !settings.new_groups}
                    onClick={() => {
                      setError("");
                      setOpen(true);
                    }}
                  >
                    Create the first group <ArrowRight size={16} />
                  </button>
                </>
              )}
            </div>
          )}
        </section>
      </div>
      {open && (
        <Modal
          label="Create group"
          onClose={() => {
            if (!busy) close();
          }}
        >
          <div className="flex justify-between items-center">
            <h2 className="text-xl">New group</h2>
            <button
              className="icon"
              disabled={!!busy}
              aria-label="Close"
              onClick={close}
            >
              <X size={20} />
            </button>
          </div>
          <form
            className="group-form"
            onSubmit={(e) => {
              e.preventDefault();
              void submit(undefined, new FormData(e.currentTarget));
            }}
          >
            <label>
              Group name
              <input
                name="name"
                placeholder="e.g. Campus photographers"
                maxLength={48}
                required
              />
            </label>
            <label>
              Description{" "}
              <span className="font-normal text-zinc-400">(optional)</span>
              <textarea
                rows={3}
                placeholder="What’s this group about?"
                name="description"
                maxLength={160}
              />
            </label>
            <label>
              Category
              <input
                name="category"
                maxLength={32}
                defaultValue="General"
                required
              />
            </label>
            <label>
              Member limit
              <input
                name="capacity"
                type="number"
                defaultValue={250}
                min={2}
                max={1000}
                required
              />
            </label>
            <label className="flex items-center gap-2">
              <input
                style={{ width: "auto" }}
                type="checkbox"
                name="approval_required"
              />{" "}
              Private group · approve new members
            </label>
            <p className="text-xs text-zinc-400">
              Everyone can find the group. Only members see its chat.
            </p>
            {error && <p role="alert">{error}</p>}
            <button type="submit" disabled={disabled} className="primary">
              {busy ? "Creating…" : "Create group"}
            </button>
          </form>
        </Modal>
      )}
    </>
  );
}
