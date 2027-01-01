"use client";
import { useEffect, useRef, useState } from "react";
import { Mic, Paperclip } from "lucide-react";
import { browser } from "@/lib/browser";
import { message, type Message } from "@/lib/messages";
import { Modal } from "@/components/modal";

const allowed = [
  "audio/webm",
  "audio/mp4",
  "audio/ogg",
  "audio/mpeg",
  "video/mp4",
  "video/webm",
  "application/pdf",
  "text/plain",
];
const size = 8388608;
export async function upload(
  room: string,
  file: File,
  id: string,
  parent?: string,
) {
  const db = browser();
  const {
    data: { user },
  } = await db.auth.getUser();
  const mime = file.type.split(";")[0];
  if (!user || !allowed.includes(mime) || !file.size || file.size > size)
    throw Error();
  const path = room + "/" + user.id + "/" + id;
  const kind = mime.startsWith("audio/")
    ? "audio"
    : mime.startsWith("video/")
      ? "video"
      : "document";
  const { error } = await db.storage
    .from("chat-files")
    .upload(path, file, { contentType: mime });
  if (error && !/duplicate|already exists/i.test(error.message)) throw Error();
  const response = await db.rpc("send_attachment", {
    p_room: room,
    p_id: id,
    p_label: file.name.slice(0, 120),
    p_kind: kind,
    p_parent: parent ?? null,
  });
  if (response.error) throw Error();
  return message.parse(response.data);
}
export function Attachment({ item }: { item: Message }) {
  const [suffix, setSuffix] = useState(".txt"),
    [url, setUrl] = useState(""),
    [failed, setFailed] = useState(false);
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  async function load() {
    try {
      const { data } = await browser()
        .storage.from("chat-files")
        .download(item.attachment!);
      if (!data || !allowed.includes(data.type.split(";")[0])) throw Error();
      setSuffix(data.type === "application/pdf" ? ".pdf" : ".txt");
      setUrl(URL.createObjectURL(data));
    } catch {
      setFailed(true);
    }
  }
  if (!url)
    return (
      <button className="min-h-11 break-all text-left underline" onClick={load}>
        {failed ? "Retry · " : "Open · "}
        {item.body}
      </button>
    );
  if (item.file_kind === "audio")
    return <audio className="max-w-full" controls src={url} />;
  if (item.file_kind === "video")
    return (
      <video className="max-h-72 max-w-full" controls playsInline src={url} />
    );
  return (
    <a
      className="break-all underline"
      download={url && item.body?.replace(/[^a-zA-Z0-9_-]/g, "_") + suffix}
      href={url}
    >
      Download document
    </a>
  );
}

export function Attach({
  room,
  parent,
  done,
}: {
  room: string;
  parent?: string;
  done: (item: Message) => void;
}) {
  const [open, setOpen] = useState(false),
    [recording, setRecording] = useState(false),
    [busy, setBusy] = useState(false);
  const device = useRef<MediaRecorder | null>(null);
  const [selected, select] = useState<{ file: File; id: string }>();
  const [error, setError] = useState("");
  function choose(file: File) {
    setError("");
    select(undefined);
    if (
      !allowed.includes(file.type.split(";")[0]) ||
      file.size > size ||
      !file.size
    ) {
      setError("Choose a supported file up to 8 MB.");
      return;
    }
    select({ file, id: crypto.randomUUID() });
  }
  useEffect(
    () => () => {
      if (device.current) {
        device.current.onstop = null;
        device.current.stream.getTracks().forEach((t) => t.stop());
      }
    },
    [],
  );
  async function record() {
    if (recording) {
      device.current?.stop();
      return;
    }
    setBusy(true);
    setError("");
    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      device.current = rec;
      const timer = setTimeout(() => {
        if (rec.state === "recording") rec.stop();
      }, 60000);
      const pieces: Blob[] = [];
      rec.ondataavailable = (e) => pieces.push(e.data);
      rec.onstop = () => {
        clearTimeout(timer);
        rec.stream.getTracks().forEach((t) => t.stop());
        setRecording(false);
        const type = rec.mimeType.split(";")[0];
        choose(
          new File(pieces, "Voice note." + (type.split("/")[1] ?? "webm"), {
            type,
          }),
        );
      };
      rec.start();
      setRecording(true);
    } catch {
      stream?.getTracks().forEach((t) => t.stop());
      setError("Microphone unavailable. Check permission or attach audio.");
    } finally {
      setBusy(false);
    }
  }
  function close() {
    if (!busy && !recording) {
      setOpen(false);
      select(undefined);
      setError("");
    }
  }
  return (
    <>
      <button
        type="button"
        className="icon"
        aria-label="Attach media or document"
        onClick={() => setOpen(true)}
      >
        <Paperclip size={18} />
      </button>
      {open && (
        <Modal label="Send attachment" onClose={close}>
          <h2 className="font-bold">Share in this chat</h2>
          <p className="my-3 text-sm text-zinc-300">
            Audio, MP4, WebM, PDF or text · Up to 8 MB
          </p>
          <input
            className="w-full p-2 text-sm"
            aria-label="Choose file"
            disabled={recording || busy}
            type="file"
            accept={allowed.join(",")}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) choose(f);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            className="mx-auto flex min-h-11 items-center gap-2 text-purple-200"
            disabled={busy}
            onClick={record}
          >
            <Mic size={18} />
            {recording ? "Stop recording" : "Record voice · 60s max"}
          </button>
          {selected && (
            <>
              <p className="break-all py-3">{selected.file.name}</p>
              <button
                type="button"
                disabled={busy || recording}
                className="w-full rounded-xl bg-purple-700 p-3"
                onClick={async () => {
                  setBusy(true);
                  try {
                    const result = await upload(
                      room,
                      selected.file,
                      selected.id,
                      parent,
                    );
                    done(result);
                    close();
                  } catch {
                    setError("Upload failed. Check the connection and retry.");
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                {busy ? "Sending…" : error ? "Retry" : "Send"}
              </button>
            </>
          )}
          {error && <p role="alert">{error}</p>}
          <button
            type="button"
            className="p-3"
            disabled={busy || recording}
            onClick={close}
          >
            Cancel
          </button>
        </Modal>
      )}
    </>
  );
}
