"use client";
import { useState } from "react";
import { Modal } from "./modal";
import type { Person } from "@/lib/schema";

export function Details({ person: p }: { person: Person }) {
  const [open, setOpen] = useState(false);
  if (
    !p.affiliation &&
    !p.graduation_year &&
    !p.bio &&
    !p.instagram &&
    !p.linkedin
  )
    return null;
  return (
    <section onPointerDown={(e) => e.stopPropagation()}>
      <button
        type="button"
        className="min-h-11 text-sm font-semibold text-purple-200"
        onClick={() => setOpen(true)}
      >
        About {p.name}
      </button>
      {open && (
        <Modal label="Student details" onClose={() => setOpen(false)}>
          <h2>{p.name}</h2>
          <p className="my-2 text-purple-200">
            {[p.course, p.campus, p.affiliation, p.graduation_year]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <p className="my-3 wrap-anywhere">{p.bio}</p>
          {p.instagram && (
            <a
              className="block p-3 underline"
              target="_blank"
              rel="noreferrer"
              href={"https://www.instagram.com/" + p.instagram + "/"}
            >
              Instagram
            </a>
          )}
          {p.linkedin && (
            <a
              className="block p-3 underline"
              target="_blank"
              rel="noreferrer"
              href={"https://www.linkedin.com/in/" + p.linkedin}
            >
              LinkedIn
            </a>
          )}
          <button className="px-4 py-3" onClick={() => setOpen(false)}>
            Close
          </button>
        </Modal>
      )}
    </section>
  );
}
