import { Details } from "./student-details";
import Image from "next/image";
import { GraduationCap } from "lucide-react";
import { avatar, type Person } from "@/lib/schema";
import "./card.css";
export function Card({ person: p }: { person: Person }) {
  return (
    <article className="profile-card">
      <Image
        fill
        preload
        unoptimized
        draggable={false}
        alt={p.name}
        src={avatar(p.avatar)}
        className="object-cover"
      />
      <div>
        <h2>
          {p.name}
          <span className="font-normal">, {p.age}</span>
        </h2>
        <div className="flex flex-wrap gap-1.5 my-3">
          {p.hobbies.map((h) => (
            <span
              key={h}
              className="rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs backdrop-blur"
            >
              {h}
            </span>
          ))}
        </div>
        <p className="flex items-center gap-2 text-sm">
          <GraduationCap className="shrink-0 text-purple-300" />
          {p.course} {p.campus && " · " + p.campus}
        </p>
        <Details person={p} />
      </div>
    </article>
  );
}
