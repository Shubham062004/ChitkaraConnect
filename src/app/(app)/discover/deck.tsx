"use client";
import { browser } from "@/lib/browser";
import { Report } from "@/components/report";
import { useEffect, useState, useRef } from "react";
import {
  motion,
  animate,
  useMotionValue,
  useTransform,
  useReducedMotion,
} from "framer-motion";
import Link from "next/link";
import { FilterMenu } from "./filters";
import { filters } from "@/lib/discovery";
import { Logo } from "@/components/logo";
import { Card } from "@/components/card";
import { avatar, type Person } from "@/lib/schema";
import { batchSchema, recycleSkips, swipeSchema } from "@/lib/discovery";
import { batch, swipe } from "./actions";

export function Deck({ me }: { me: Person }) {
  const [selection, setSelection] = useState(() => filters.parse({}));
  const [last, setLast] = useState<{
    card: Person;
    id: string;
    round: string;
    room: string | null;
  }>();
  async function undo() {
    if (!last || lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      const { data } = await browser().rpc("retract_swipe", {
        p_target: last.id,
        p_round: last.round,
        p_room: last.room,
      });
      if (data) {
        setRequest(undefined);
        setEmpty(false);
        setError(false);
        setQueue((q) => [last.card, ...q.filter((p) => p.id !== last.id)]);
        setLast(undefined);
      } else setError(true);
    } catch {
      setError(true);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const [queue, setQueue] = useState<Person[]>([]);
  const [empty, setEmpty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [hint, setHint] = useState(false);
  const [error, setError] = useState(false);
  const [request, setRequest] = useState<string>();
  const round = useRef("");
  const lock = useRef(false);
  const reduce = useReducedMotion();
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-180, 180], [-12, 12]);
  const tint = useTransform(
    x,
    [-125, 0, 125],
    ["#f43f5e55", "#00000000", "#8b5cf666"],
  );
  const key = "round-" + me.id;
  const card = queue[0];

  useEffect(() => {
    if (queue.length > 3 || busy || empty || error) return;
    let active = true;
    async function load() {
      round.current = sessionStorage.getItem(key) || crypto.randomUUID();
      sessionStorage.setItem(key, round.current);
      const fetchCards = () =>
        batch(
          batchSchema.parse({
            p_round: round.current,
            ...selection,
            p_queued: queue.map((p) => p.id),
          }),
        );
      let cards = await fetchCards();
      if (!active) return;
      if (!cards.length && !queue.length && recycleSkips) {
        round.current = crypto.randomUUID();
        sessionStorage.setItem(key, round.current);
        cards = await fetchCards();
      }
      if (!active) return;
      if (!cards.length) {
        if (!queue.length) setEmpty(true);
        return;
      }
      if (!localStorage.getItem("swipe-hint-" + me.id)) {
        setHint(true);
        localStorage.setItem("swipe-hint-" + me.id, "shown");
      }
      setQueue((q) => q.concat(cards));
    }
    load().catch(() => {
      if (active) setError(true);
    });
    return () => {
      active = false;
    };
  }, [queue, busy, empty, error, key, me.id, selection]);
  useEffect(() => {
    queue.slice(1, 4).forEach((p) => {
      const img = new Image();
      img.src = avatar(p.avatar);
    });
  }, [queue]);
  useEffect(() => {
    if (!hint && !request) return;
    const id = setTimeout(() => {
      setHint(false);
      setRequest(undefined);
    }, 4500);
    return () => clearTimeout(id);
  }, [hint, request]);

  async function choose(right: boolean) {
    if (!card || lock.current) return;
    lock.current = true;
    setBusy(true);
    setHint(false);
    setRequest(undefined);
    try {
      const [response] = await Promise.all([
        swipe(
          swipeSchema.parse({
            p_target: card.id,
            p_direction: right ? "right" : "left",
            p_round: round.current,
          }),
        ),
        animate(x, reduce ? 0 : right ? 680 : -680, {
          duration: reduce ? 0 : 0.24,
        }),
      ]);
      if (response.error === "retry") throw Error();
      if (!response.error)
        setLast({
          card,
          id: card.id,
          round: round.current,
          room: response.result?.room ?? null,
        });
      if (response.result) setRequest(response.result.room);
      setQueue((q) => q.slice(1));
    } catch {
      setError(true);
    } finally {
      x.set(0);
      setBusy(false);
      lock.current = false;
    }
  }
  return (
    <>
      <header>
        <Logo variant="icon" />
        {last && (
          <button
            disabled={busy}
            onClick={undo}
            className="min-h-11 px-2 text-sm text-purple-200"
          >
            Undo
          </button>
        )}
        <FilterMenu
          age={me.age}
          value={selection}
          disabled={busy}
          apply={(next) => {
            setSelection(next);
            setLast(undefined);
            setError(false);
            setEmpty(false);
            setQueue([]);
          }}
        />
        {card && <Report key={card.id} target={card.id} kind="profile" />}
      </header>
      <div className="relative flex flex-1 min-h-[360px] overflow-hidden rounded-[28px]">
        {card ? (
          <motion.div
            key={card.id}
            className="absolute inset-0 cursor-grab touch-none active:cursor-grabbing"
            tabIndex={0}
            role="group"
            aria-label="Swipe right to talk, left to skip. You can also use the arrow keys."
            drag={busy ? false : "x"}
            dragMomentum={false}
            style={{ x, rotate: reduce ? 0 : rotate }}
            onKeyDown={(e) => {
              if (!e.repeat && ["ArrowLeft", "ArrowRight"].includes(e.key))
                void choose(e.key === "ArrowRight");
            }}
            onDragEnd={(_, info) => {
              const dx = info.offset.x;
              if (
                Math.abs(dx) > 85 ||
                (Math.abs(dx) > 28 && Math.abs(info.velocity.x) > 610)
              )
                void choose(dx > 0);
              else animate(x, 0, { duration: reduce ? 0 : 0.2 });
            }}
          >
            <Card person={card} />
            {card.hobbies.some((h) =>
              me.hobbies.some((m) => m.toLowerCase() === h.toLowerCase()),
            ) && (
              <span className="pointer-events-none absolute top-4 left-4 rounded-full bg-black/70 px-3 py-2 text-xs text-white">
                Both into{" "}
                {card.hobbies.find((h) =>
                  me.hobbies.some((m) => m.toLowerCase() === h.toLowerCase()),
                )}
              </span>
            )}
            <motion.div
              className="pointer-events-none absolute inset-0"
              style={{ backgroundColor: tint }}
            />
          </motion.div>
        ) : empty ? (
          <p className="empty">You&apos;ve seen everyone, check back soon</p>
        ) : (
          <div className="skeleton" />
        )}
        {error ? (
          <button
            className="absolute inset-x-4 top-3 rounded-2xl bg-rose-950"
            onClick={() => setError(false)}
          >
            Connection failed · Retry
          </button>
        ) : request ? (
          <Link
            className="absolute top-4 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-violet-700 px-5 py-3 text-sm font-semibold"
            href="/chats?tab=requests"
          >
            Request sent · View requests
          </Link>
        ) : (
          hint && (
            <p className="absolute top-4 self-center pointer-events-none inset-x-0 text-center text-xs">
              <span className="rounded-full bg-black/70 px-4 py-2">
                Swipe right to send a request or left to skip
              </span>
            </p>
          )
        )}
      </div>
    </>
  );
}
