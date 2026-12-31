"use client";

import { useState, useTransition } from "react";
import { Modal } from "@/components/modal";
import { unblock } from "./privacy";

type Block = { user_id: string; display_name: string | null };
export function Blocked({ people }: { people: Block[] }) {
  const [selected, choose] = useState<Block | null>(null);
  const [pending, start] = useTransition();
  const [failed, fail] = useState(false);
  return (
    <details className="rounded-2xl border border-white/10 bg-[#171326] px-4 text-sm">
      <summary className="cursor-pointer py-4 font-semibold">
        Blocked accounts ({people.length})
      </summary>
      {!people.length && (
        <p className="pb-4 text-zinc-400">You haven’t blocked anyone.</p>
      )}
      <ul className="divide-y divide-white/10">
        {people.map((person) => (
          <li
            key={person.user_id}
            className="flex items-center justify-between gap-3 py-1"
          >
            <span className="min-w-0 break-words">
              {person.display_name ?? "Unavailable account"}
            </span>
            <button
              className="min-h-11 px-2 font-semibold text-purple-300"
              aria-label={
                "Unblock " + (person.display_name ?? "unavailable account")
              }
              onClick={() => {
                fail(false);
                choose(person);
              }}
            >
              Unblock
            </button>
          </li>
        ))}
      </ul>
      {selected && (
        <Modal
          label="Unblock account"
          onClose={() => {
            if (!pending) choose(null);
          }}
        >
          <h2 className="break-words text-xl font-semibold">
            Unblock {selected.display_name ?? "this account"}?
          </h2>
          <p className="my-4 text-sm text-zinc-300">
            You may see each other’s messages in shared groups again. Your old
            direct chat stays closed.
          </p>
          {failed && (
            <p role="alert" className="mb-3 text-rose-300">
              Couldn’t unblock this account. Refresh your profile and try again.
            </p>
          )}
          <button
            className="primary"
            disabled={pending}
            onClick={() =>
              start(async () => {
                try {
                  if (await unblock(selected.user_id)) choose(null);
                  else fail(true);
                } catch {
                  fail(true);
                }
              })
            }
          >
            {pending ? "Unblocking…" : "Confirm unblock"}
          </button>
          <button
            className="mt-2 min-h-11 w-full text-zinc-300"
            disabled={pending}
            onClick={() => choose(null)}
          >
            Cancel
          </button>
        </Modal>
      )}
    </details>
  );
}
