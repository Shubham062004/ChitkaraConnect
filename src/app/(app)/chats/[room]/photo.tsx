"use client";
import { useEffect, useState } from "react";
import Image from "next/image";
import { browser } from "@/lib/browser";

export function Photo({ path, file }: { path?: string; file?: File }) {
  const [url, setUrl] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true,
      object = "";
    async function load() {
      const data =
        file ??
        (await browser().storage.from("chat-images").download(path!)).data;
      if (!active) return;
      if (!data) {
        setUrl("failed");
        return;
      }
      object = URL.createObjectURL(data);
      setUrl(object);
    }
    void load();
    return () => {
      active = false;
      if (object) URL.revokeObjectURL(object);
    };
  }, [path, file, retry]);
  if (url === "failed")
    return <button onClick={() => setRetry((n) => n + 1)}>Retry photo</button>;
  return (
    <div className="relative h-44 w-44 max-w-full rounded-xl overflow-hidden bg-black/20">
      {url && (
        <Image
          unoptimized
          src={url}
          alt="Shared photo"
          fill
          className="object-contain"
        />
      )}
    </div>
  );
}
