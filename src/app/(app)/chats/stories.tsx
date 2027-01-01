"use client";
import Image from "next/image";
import { useEffect, useState, useCallback } from "react";
import { browser } from "@/lib/browser";
import { compress } from "@/lib/photos";
import { useInbox } from "@/components/live";
import { Modal } from "@/components/modal";
import { avatar } from "@/lib/schema";

type Story = {
  id: string;
  author: string;
  caption: string;
  kind: string;
  media: string | null;
  expires_at: string;
  audience: string;
};
type Viewer = { id: string; name: string; reaction: string | null };
const style = "rounded-xl bg-white/10 p-3 text-sm";
async function action(id: string, op: string, value?: string) {
  const { data, error } = await browser().rpc("story_action", {
    p_id: id,
    p_action: op,
    p_value: value ?? null,
  });
  if (error) throw Error();
  return data;
}
function StoryMedia({ item }: { item: Story }) {
  const [url, setUrl] = useState(""),
    [error, setError] = useState(false);
  useEffect(() => {
    if (!item.media) return;
    let alive = true,
      src = "";
    void browser()
      .storage.from(item.kind === "photo" ? "chat-images" : "chat-files")
      .download(item.media)
      .then(({ data }) => {
        if (!alive) return;
        if (!data) {
          setError(true);
          return;
        }
        src = URL.createObjectURL(data);
        setUrl(src);
      });
    return () => {
      alive = false;
      if (src) URL.revokeObjectURL(src);
    };
  }, [item]);
  if (!item.media) return null;
  if (!url) return <p>{error ? "Media unavailable" : "Loading…"}</p>;
  return item.kind === "video" ? (
    <video controls playsInline className="mx-auto max-h-[40dvh]" src={url} />
  ) : (
    <Image
      width={600}
      height={600}
      unoptimized
      alt="Story photo"
      className="max-h-[40dvh] object-contain"
      src={url}
    />
  );
}
export function Stories() {
  const { rooms, me, settings } = useInbox();
  const friends = rooms
    .filter((r) => r.request_status === "accepted")
    .map((r) => r.person);
  const [items, setItems] = useState<Story[]>([]);
  const [muted, setMuted] = useState<string[]>([]);
  const [item, setItem] = useState<Story>();
  const [edit, setEdit] = useState(false),
    [specific, setSpecific] = useState(false);
  const [viewers, setViewers] = useState<Viewer[]>([]);
  const [status, setStatus] = useState(""),
    [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const { data, error } = await browser()
        .from("stories")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw Error();
      setItems(data);
      const target = new URL(location.href).searchParams.get("story");
      if (target) {
        const selected = data.find((row) => row.id === target);
        window.history.replaceState(null, "", "/chats");
        if (selected) {
          setItem(selected);
          await action(selected.id, "view");
        } else setStatus("This story is no longer available.");
      }
      setMuted(await action(me, "muted"));
    } catch {
      setStatus("Stories unavailable. Try again later.");
    }
  }, [me]);
  useEffect(() => {
    const start = setTimeout(refresh, 0),
      tick = setInterval(refresh, 60000);
    return () => {
      clearTimeout(start);
      clearInterval(tick);
    };
  }, [refresh]);
  useEffect(() => {
    if (!item) return;
    const expiry = setTimeout(
      () => {
        setItem(undefined);
        void refresh();
      },
      Math.max(0, Date.parse(item.expires_at) - Date.now()),
    );
    return () => {
      clearTimeout(expiry);
    };
  }, [item, refresh]);
  async function open(s: Story) {
    setItem(s);
    setStatus("");
    setViewers([]);
    try {
      if (s.author === me) setViewers(await action(s.id, "viewers"));
      else await action(s.id, "view");
    } catch {
      setItem(undefined);
      setStatus("Story no longer available.");
      void refresh();
    }
  }
  async function act(id: string, op: string, value?: string) {
    if (busy) return;
    setBusy(true);
    try {
      await action(id, op, value);
      setStatus("Done.");
      if (["delete", "mute"].includes(op)) setItem(undefined);
      await refresh();
    } catch {
      setStatus("Could not complete action. Please retry.");
    } finally {
      setBusy(false);
    }
  }
  async function publish(fields: FormData) {
    if (busy) return;
    setBusy(true);
    setStatus("");
    try {
      const file = fields.get("media") as File;
      const caption = String(fields.get("caption")).trim();
      const selected = specific ? fields.getAll("audience") : null;
      if (selected && !selected.length)
        return setStatus("Select at least one connection.");
      if (!caption && !file?.size)
        return setStatus("Add text, a photo or a video.");
      const db = browser(),
        id = crypto.randomUUID();
      let kind = "text";
      if (file?.size) {
        kind = file.type.startsWith("video/") ? "video" : "photo";
        const media = kind === "photo" ? await compress(file) : file;
        if (
          media.size > 8388608 ||
          !["image/jpeg", "video/mp4", "video/webm"].includes(media.type)
        )
          return setStatus("Choose a supported file.");
        const { error } = await db.storage
          .from(kind === "photo" ? "chat-images" : "chat-files")
          .upload("stories/" + me + "/" + id, media, {
            contentType: media.type,
          });
        if (error) throw Error();
      }
      const { error } = await db.rpc("publish_story", {
        p_id: id,
        p_caption: caption,
        p_kind: kind,
        p_selected: selected,
      });
      if (error) throw Error();
      setEdit(false);
      setSpecific(false);
      await refresh();
    } catch {
      setStatus(
        "Could not publish. Check your file and the 12-story daily limit.",
      );
    } finally {
      setBusy(false);
    }
  }
  function name(id: string) {
    return id === me
      ? "You"
      : (friends.find((f) => f.id === id)?.name ?? "Connection");
  }
  if (!settings.stories) return null;
  const index = item ? items.findIndex((s) => s.id === item.id) : -1;
  return (
    <>
      <section
        aria-label="Stories"
        className="mb-2 flex shrink-0 gap-3 overflow-x-auto py-2"
      >
        <button
          className="shrink-0 rounded-2xl border border-purple-400/40 p-3 text-sm text-purple-200"
          onClick={() => {
            setStatus("");
            setEdit(true);
          }}
        >
          + Story
        </button>
        {items.map((s) => {
          const person = friends.find((f) => f.id === s.author);
          return (
            <button
              key={s.id}
              onClick={() => open(s)}
              className="flex w-16 shrink-0 flex-col items-center gap-1 text-xs"
            >
              {person ? (
                <Image
                  src={avatar(person.avatar)}
                  alt=""
                  unoptimized
                  width={42}
                  height={42}
                  className="rounded-full ring-2 ring-fuchsia-400"
                />
              ) : (
                <span className="grid size-10 place-items-center rounded-full bg-purple-800">
                  ✦
                </span>
              )}
              <span className="w-full truncate">{name(s.author)}</span>
            </button>
          );
        })}
      </section>
      {!item && !edit && status && (
        <p role="status" className="text-xs">
          {status}
        </p>
      )}
      {edit && (
        <Modal
          label="Share story"
          onClose={() => {
            if (!busy) setEdit(false);
          }}
        >
          <h2 className="text-lg font-bold">Share for 24 hours</h2>
          <form
            className="my-3 grid gap-3 text-left text-sm"
            onSubmit={(e) => {
              e.preventDefault();
              void publish(new FormData(e.currentTarget));
            }}
          >
            <textarea
              className={style}
              aria-label="Story text or caption"
              placeholder="What’s new?"
              name="caption"
              maxLength={500}
            />
            <label>
              Photo up to 5 MB or MP4/WebM up to 8 MB
              <input
                type="file"
                name="media"
                className="mt-2 w-full"
                accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
              />
            </label>
            <select
              className="rounded-xl bg-zinc-900 p-3"
              aria-label="Audience"
              value={specific ? "selected" : "all"}
              onChange={(e) => setSpecific(e.target.value === "selected")}
            >
              <option value="all">Connections only</option>
              <option value="selected">Selected connections</option>
            </select>
            {specific && (
              <div className="max-h-36 overflow-auto">
                {friends.map((f) => (
                  <label className="block py-2" key={f.id}>
                    <input type="checkbox" name="audience" value={f.id} />{" "}
                    {f.name}
                  </label>
                ))}
              </div>
            )}
            <button className="rounded-xl bg-purple-700 p-3" disabled={busy}>
              Publish
            </button>
          </form>
          {muted.map((id) => (
            <button
              key={id}
              className={style}
              onClick={() => act(id, "unmute")}
            >
              Unmute {name(id)}
            </button>
          ))}
          <p role="status" aria-live="polite">
            {status}
          </p>
          <button
            className="p-3"
            disabled={busy}
            onClick={() => setEdit(false)}
          >
            Close
          </button>
        </Modal>
      )}
      {item && (
        <Modal label="Story viewer" onClose={() => setItem(undefined)}>
          <progress
            aria-valuetext={"Story " + (index + 1) + " of " + items.length}
            aria-label="Story position"
            className="h-1 w-full"
            max={items.length || 1}
            value={index + 1}
          />
          <h2 className="my-3 font-semibold">
            {name(item.author)} · {index + 1}/{items.length}
          </h2>
          <StoryMedia key={item.id} item={item} />
          <p className="my-3 max-h-48 overflow-auto whitespace-pre-wrap wrap-anywhere rounded-2xl bg-gradient-to-br from-purple-800 to-fuchsia-950 p-4 text-lg">
            {item.caption}
          </p>
          {item.author === me ? (
            <>
              <details>
                <summary className="py-3">Viewers ({viewers.length})</summary>
                {viewers.map((v) => (
                  <p key={v.id}>
                    {v.name} {v.reaction}
                  </p>
                ))}
              </details>
              <button
                disabled={busy}
                className={style}
                onClick={() => {
                  if (confirm("Delete this story?"))
                    void act(item.id, "delete");
                }}
              >
                Delete
              </button>
            </>
          ) : (
            <>
              <div className="flex flex-wrap justify-center gap-1">
                {["❤️", "👏", "😂"].map((r) => (
                  <button
                    key={r}
                    className={style}
                    onClick={() => act(item.id, "react", r)}
                  >
                    {r}
                  </button>
                ))}
                <button
                  className={style}
                  onClick={() => act(item.author, "mute")}
                >
                  Mute
                </button>
              </div>
              <form
                key={item.id}
                className="mt-3 grid grid-cols-2 gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  const form = e.currentTarget;
                  const op = (
                    e.nativeEvent as SubmitEvent
                  ).submitter?.getAttribute("value");
                  void act(
                    item.id,
                    op === "report" ? "report" : "reply",
                    String(new FormData(form).get("text")),
                  );
                }}
              >
                <input
                  className={style + " col-span-2"}
                  required
                  maxLength={500}
                  name="text"
                  placeholder="Reply or describe a concern"
                  aria-label="Reply or report details"
                />
                <button className={style} disabled={busy}>
                  Reply privately
                </button>
                <button value="report" className={style} disabled={busy}>
                  Report
                </button>
              </form>
            </>
          )}
          <p role="status">{status}</p>
          <div className="mt-2 flex justify-between">
            <button
              className="p-3"
              disabled={index <= 0}
              onClick={() => open(items[index - 1])}
            >
              Previous
            </button>
            <button className="p-3" onClick={() => setItem(undefined)}>
              Close
            </button>
            <button
              className="p-3"
              disabled={index < 0 || index + 1 >= items.length}
              onClick={() => open(items[index + 1])}
            >
              Next
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
