"use client";

import { Stories } from "./stories";
import { browser } from "@/lib/browser";
import { Report } from "@/components/report";
import { useLayoutEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, X } from "lucide-react";
import { Card } from "@/components/card";
import { useInbox } from "@/components/live";
import { Modal } from "@/components/modal";
import { avatar, type Person } from "@/lib/schema";
import type { Conversation } from "@/lib/inbox";
import { respond } from "./actions";

function RequestPhoto({ person }: { person: Person }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);

  useLayoutEffect(() => {
    if (open) {
      restoreFocus.current = true;
    } else if (restoreFocus.current) {
      trigger.current?.focus();
      restoreFocus.current = false;
    }
  }, [open]);

  return (
    <>
      <button
        type="button"
        ref={trigger}
        className="block size-[54px] shrink-0 rounded-full ring-2 ring-violet-400/40 hover:ring-violet-300"
        onClick={() => setOpen(true)}
        aria-label={"View profile for " + person.name}
        aria-haspopup="dialog"
      >
        <Image
          width={54}
          height={54}
          alt=""
          className="size-[54px] rounded-full object-cover"
          src={avatar(person.avatar)}
          unoptimized
        />
      </button>
      {open && (
        <Modal
          label={person.name + "’s profile"}
          onClose={() => setOpen(false)}
        >
          <div className="relative h-[min(62dvh,440px)] min-h-72 text-left">
            <Card person={person} />
            <button
              type="button"
              className="icon absolute right-2 top-2 bg-black/75 text-white hover:bg-black"
              aria-label="Close profile"
              onClick={() => setOpen(false)}
            >
              <X size={20} aria-hidden />
            </button>
          </div>
          <Report kind="profile" target={person.id} />
        </Modal>
      )}
    </>
  );
}

export default function Chats() {
  const { me, rooms, online, refresh, failed, prefs, drafts } = useInbox();
  const params = useSearchParams();
  const router = useRouter();
  const archived = params.get("tab") === "archive";
  const friends = params.get("tab") === "friends";
  const history = params.get("tab") === "history";
  const viewingRequests = params.get("tab") === "requests";
  const [busy, setBusy] = useState<string>();
  const [feedback, setFeedback] = useState("");
  const messages = rooms.filter((room) => room.request_status === "accepted");
  const requests = rooms.filter((room) => room.request_status !== "accepted");
  const unread = messages.reduce(
    (sum, room) =>
      sum +
      (prefs[room.room]?.muted || prefs[room.room]?.archived ? 0 : room.unread),
    0,
  );
  const incoming = requests.filter(
    (room) => room.request_status === "pending" && room.starter !== me,
  ).length;
  const items = history
    ? requests.filter((r) => r.request_status === "declined")
    : friends
      ? [...messages].sort((a, b) => a.person.name.localeCompare(b.person.name))
      : viewingRequests
        ? requests
        : messages
            .filter((r) => !!prefs[r.room]?.archived === archived)
            .sort(
              (a, b) =>
                Number(!!prefs[b.room]?.pinned) -
                Number(!!prefs[a.room]?.pinned),
            );
  async function cancel(room: Conversation) {
    if (busy) return;
    setBusy(room.room);
    setFeedback("");
    try {
      const { data } = await browser().rpc("retract_swipe", {
        p_target: room.person.id,
        p_room: room.room,
        p_round: null,
      });
      setFeedback(
        data ? "Request cancelled." : "This request is no longer pending.",
      );
      await refresh();
    } catch {
      setFeedback("Could not cancel. Try again.");
    } finally {
      setBusy(undefined);
    }
  }

  async function decide(room: Conversation, accept: boolean) {
    if (busy) return;
    setBusy(room.room);
    setFeedback("");
    try {
      if (!(await respond(room.room, accept))) {
        setFeedback("This request is unavailable. Refresh and try again.");
        await refresh();
        return;
      }
      await refresh();
      if (accept) router.push("/chats/" + room.room);
      else setFeedback("Request declined.");
    } catch {
      setFeedback("Could not update the request. Try again.");
    } finally {
      setBusy(undefined);
    }
  }

  return (
    <>
      <header>
        <h1>Chats</h1>
      </header>
      {!friends && !history && !viewingRequests && !archived && <Stories />}
      <div
        role="group"
        aria-label="Chat views"
        className="mb-3 flex rounded-2xl bg-white/5 p-1"
      >
        <Link
          href="/chats"
          aria-current={
            !archived && !friends && !history && !viewingRequests
              ? "page"
              : undefined
          }
          className="grid min-h-11 flex-1 place-items-center rounded-xl text-sm font-semibold text-zinc-300 aria-[current=page]:bg-violet-600 aria-[current=page]:text-white"
        >
          Messages {unread ? "(" + unread + ")" : ""}
        </Link>
        <Link
          href="/chats?tab=requests"
          aria-current={viewingRequests ? "page" : undefined}
          className="grid min-h-11 flex-1 place-items-center rounded-xl text-sm font-semibold text-zinc-300 aria-[current=page]:bg-violet-600 aria-[current=page]:text-white"
        >
          Requests {incoming ? "(" + incoming + ")" : ""}
        </Link>
      </div>
      <nav className="flex justify-evenly text-sm text-purple-200">
        <Link
          href="/chats?tab=friends"
          className="py-3 aria-[current=page]:underline"
          aria-current={friends ? "page" : undefined}
        >
          Friends ({messages.length})
        </Link>
        <Link
          href="/chats?tab=history"
          className="py-3 aria-[current=page]:underline"
          aria-current={history ? "page" : undefined}
        >
          Declined requests
        </Link>
        <Link
          className="py-3 aria-[current=page]:underline"
          href="/chats?tab=archive"
          aria-current={archived ? "page" : undefined}
        >
          Archive
        </Link>
      </nav>
      {failed && (
        <button onClick={refresh} className="text-rose-300">
          Could not refresh · Retry
        </button>
      )}
      {feedback && (
        <p role="status" className="mb-2 text-sm text-zinc-300">
          {feedback}
        </p>
      )}
      {!items.length && (
        <p className="empty">
          {history
            ? "No declined requests."
            : friends
              ? "Accepted connections will appear here."
              : viewingRequests
                ? "Requests you send or receive will appear here."
                : "Accepted chats will appear here."}
        </p>
      )}
      {items.map((room) => {
        const isIncoming = room.starter !== me;
        const accepted = room.request_status === "accepted";
        const canRespond = isIncoming && room.request_status === "pending";
        const name = room.person.name;
        const content = (
          <>
            {canRespond ? (
              <RequestPhoto person={room.person} />
            ) : (
              <div className="relative shrink-0">
                <Image
                  width={54}
                  height={54}
                  alt=""
                  className="size-[54px] rounded-full object-cover"
                  src={avatar(room.person.avatar)}
                  unoptimized
                />
                {accepted && online.has(room.person.id) && (
                  <span
                    className="absolute bottom-0 right-0 size-3.5 rounded-full border-2 border-[#0d0b18] bg-emerald-400"
                    aria-label="Online"
                  />
                )}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">
                {prefs[room.room]?.pinned && "📌 "}
                {prefs[room.room]?.muted && "🔕 "}
                {name}
              </p>
              {accepted ? (
                <p className="truncate text-sm text-zinc-400">
                  {friends
                    ? room.person.course
                    : drafts.has(room.room)
                      ? "Draft · " + drafts.get(room.room)
                      : (room.preview ?? "Say hello")}
                </p>
              ) : (
                <>
                  <p className="truncate text-xs text-zinc-400">
                    {room.person.course}
                  </p>
                  <p
                    className={
                      "mt-1 text-xs " +
                      (room.request_status === "declined"
                        ? "text-rose-300"
                        : "text-violet-200")
                    }
                  >
                    {room.request_status === "declined"
                      ? "Declined by " + name
                      : isIncoming
                        ? "Wants to connect"
                        : "Waiting for " + name}
                  </p>
                </>
              )}
            </div>
          </>
        );
        return accepted ? (
          <Link
            href={"/chats/" + room.room}
            key={room.room}
            className="flex items-center gap-3 border-b border-white/10 py-4"
          >
            {content}
            {!!room.unread && (
              <span className="badge" aria-label={room.unread + " unread"}>
                {room.unread}
              </span>
            )}
          </Link>
        ) : (
          <article
            key={room.room}
            className="mb-3 flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-3"
          >
            {content}
            {!isIncoming && room.request_status === "pending" && (
              <button
                className="min-h-11 px-2 text-sm text-purple-200"
                disabled={!!busy}
                onClick={() => cancel(room)}
              >
                Cancel
              </button>
            )}
            {canRespond && (
              <div className="flex shrink-0 gap-2">
                <button
                  type="button"
                  className="icon bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30"
                  disabled={!!busy}
                  onClick={() => void decide(room, true)}
                  aria-label={"Accept request from " + name}
                  title="Accept"
                >
                  <Check size={21} aria-hidden />
                </button>
                <button
                  type="button"
                  className="icon bg-rose-500/20 text-rose-300 hover:bg-rose-500/30"
                  disabled={!!busy}
                  onClick={() => void decide(room, false)}
                  aria-label={"Decline request from " + name}
                  title="Decline"
                >
                  <X size={21} aria-hidden />
                </button>
              </div>
            )}
          </article>
        );
      })}
    </>
  );
}
