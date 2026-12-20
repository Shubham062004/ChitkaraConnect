"use client";
import { Modal } from "./modal";
import { avatar, type Person } from "@/lib/schema";
import Image from "next/image";
import Link from "next/link";
export function Celebrate({
  me,
  other,
  room,
  close,
}: {
  me: Person;
  other: Person;
  room: string;
  close: () => void;
}) {
  return (
    <Modal label="New match" onClose={close}>
      <div className="my-7 flex justify-center -space-x-4">
        {[me, other].map((p) => (
          <Image
            key={p.id}
            src={avatar(p.avatar)}
            alt={p.name}
            unoptimized
            width={98}
            height={98}
            className="rounded-full ring-4 ring-purple-400 shadow-lg shadow-violet-500/40"
          />
        ))}
      </div>
      <h2 className="gradient mb-5">It’s a match!</h2>
      <Link className="primary" href={"/chats/" + room} onClick={close}>
        Send message
      </Link>
      <button className="mt-2" onClick={close}>
        Keep swiping
      </button>
    </Modal>
  );
}
