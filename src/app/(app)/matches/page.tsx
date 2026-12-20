import { server } from "@/lib/server";
import { inboxSchema } from "@/lib/inbox";
import { avatar } from "@/lib/schema";
import Image from "next/image";
import Link from "next/link";

export default async function Matches() {
  const { data, error } = await (await server()).rpc("inbox");
  if (error) throw new Error("Could not load matches.");
  const matches = inboxSchema.parse(data).filter((c) => c.matched);
  return (
    <>
      <header>
        <h1>Matches</h1>
      </header>
      {!matches.length ? (
        <p className="empty">Your mutual matches will appear here.</p>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {matches.map(({ room, person: p }) => (
            <Link
              key={room}
              href={"/chats/" + room}
              className="relative isolate flex aspect-[4/5] items-end overflow-hidden rounded-3xl bg-white/5"
            >
              <Image
                fill
                unoptimized
                alt=""
                src={avatar(p.avatar)}
                className="object-cover"
              />
              <span className="relative w-full bg-linear-to-t from-black/90 to-transparent px-3 pb-4 pt-12 font-semibold">
                <span className="line-clamp-2 wrap-anywhere">
                  {p.name}, {p.age}
                </span>
              </span>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
