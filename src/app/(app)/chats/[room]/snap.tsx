"use client";
import { useEffect, useState } from "react";
import Image from "next/image";
import { Modal } from "@/components/modal";
import { browser } from "@/lib/browser";
import { message, type Message } from "@/lib/messages";
import { compress } from "@/lib/photos";
import { Report } from "@/components/report";

const warning = "Screenshots and recordings cannot be prevented.";
export function SendSnap({
  room,
  done,
}: {
  room: string;
  done: (item: Message) => void;
}) {
  const [open, setOpen] = useState(false),
    [once, setOnce] = useState(true),
    [busy, setBusy] = useState(false);
  const [file, setFile] = useState<File>(),
    [error, setError] = useState("");
  async function send() {
    if (!file || busy) return;
    setBusy(true);
    setError("");
    try {
      const media = file.type.startsWith("image/")
        ? await compress(file)
        : file;
      if (
        media.size > 2097152 ||
        !["image/jpeg", "video/mp4", "video/webm"].includes(media.type)
      )
        return setError("Choose a smaller photo or a video up to 2 MB.");
      const encoded = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(",")[1]);
        reader.onerror = reject;
        reader.readAsDataURL(media);
      });
      const { data, error } = await browser().rpc("send_snap", {
        p_room: room,
        p_id: crypto.randomUUID(),
        p_once: once,
        p_mime: media.type,
        p_base64: encoded,
      });
      if (error) throw Error();
      done(message.parse(data));
    } catch {
      setError(
        "Could not send this snap. Check size, availability and connection.",
      );
    } finally {
      setBusy(false);
    }
  }
  function close() {
    if (!busy) {
      setFile(undefined);
      setError("");
      setOpen(false);
    }
  }
  return (
    <>
      <button className="secondary mb-3" onClick={() => setOpen(true)}>
        Send a snap
      </button>
      {open && (
        <Modal label="Send a snap" onClose={close}>
          <h2 className="text-lg font-bold">Send a snap</h2>
          <p className="my-3 text-sm text-zinc-300">
            Photos or MP4 and WebM clips up to 2 MB. All snaps expire after 24
            hours. {warning}
          </p>
          {["Camera", "Gallery"].map((label) => (
            <label
              className="block py-3 text-purple-200 focus-within:outline-2 focus-within:outline-purple-300"
              key={label}
            >
              {label}
              <input
                className="sr-only"
                type="file"
                accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
                capture={label === "Camera" ? "environment" : undefined}
                disabled={busy}
                onChange={(e) => {
                  setFile(e.target.files?.[0]);
                  setError("");
                }}
              />
            </label>
          ))}
          <p className="break-all text-sm">{file?.name}</p>
          <label className="my-3 flex min-h-11 items-center justify-center gap-2">
            <input
              type="checkbox"
              checked={once}
              onChange={(e) => setOnce(e.target.checked)}
            />
            View once
          </label>
          {error && <p role="alert">{error}</p>}
          <button disabled={busy || !file} className="secondary" onClick={send}>
            {busy
              ? "Sending…"
              : once
                ? "Send once"
                : "Allow replay for 24 hours"}
          </button>
          <button className="p-3" onClick={close}>
            Cancel
          </button>
        </Modal>
      )}
    </>
  );
}
export function Snap({ item, mine }: { item: Message; mine: boolean }) {
  const [media, setMedia] = useState<{ url: string; video: boolean }>(),
    [busy, setBusy] = useState(false),
    [opened, setOpened] = useState(false),
    [expired, setExpired] = useState(false),
    [failed, setFailed] = useState(false);
  const seen = opened || !!item.opened_at;
  useEffect(() => {
    const timer = setTimeout(
      () => {
        setExpired(true);
        setMedia(undefined);
      },
      Math.max(0, Date.parse(item.expires_at!) - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [item.expires_at]);
  useEffect(() => {
    const hide = () => {
      if (document.hidden) setMedia(undefined);
    };
    document.addEventListener("visibilitychange", hide);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      if (media) URL.revokeObjectURL(media.url);
    };
  }, [media]);
  async function open() {
    setBusy(true);
    setFailed(false);
    try {
      const { data, error } = await browser().rpc("open_snap", {
        p_id: item.id,
      });
      if (error) throw Error();
      if (!data) {
        setExpired(true);
        return;
      }
      setOpened(true);
      const bytes = Uint8Array.from(atob(data.payload), (s) => s.charCodeAt(0));
      if (document.hidden || Date.parse(item.expires_at!) <= Date.now()) return;
      setMedia({
        url: URL.createObjectURL(new Blob([bytes], { type: data.mime })),
        video: data.mime !== "image/jpeg",
      });
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button
        className="min-h-11 font-semibold"
        disabled={expired || mine || busy || !!(item.snap_once && seen)}
        onClick={open}
      >
        {expired
          ? "Expired"
          : busy
            ? "Opening…"
            : mine
              ? seen
                ? "Snap opened"
                : "Snap sent"
              : seen
                ? item.snap_once
                  ? "Opened"
                  : "Replay snap"
                : item.snap_once
                  ? "Open once"
                  : "Open 24-hour snap"}
      </button>
      {failed && (
        <p role="alert">
          Snap unavailable. A view-once snap may already be consumed.
        </p>
      )}
      {media && (
        <Modal label="Private snap" onClose={() => setMedia(undefined)}>
          {media.video ? (
            <video
              playsInline
              controls
              autoPlay
              src={media.url}
              className="max-h-[60dvh]"
            />
          ) : (
            <Image
              alt="Private snap"
              unoptimized
              width={600}
              height={600}
              className="max-h-[60dvh] object-contain"
              src={media.url}
            />
          )}
          <p className="my-2 text-xs">{warning}</p>
          <Report kind="message" target={item.id} />
          <button className="p-3" onClick={() => setMedia(undefined)}>
            Close
          </button>
        </Modal>
      )}
    </>
  );
}
