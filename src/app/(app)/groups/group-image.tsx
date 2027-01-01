"use client";
import { useEffect, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { compress } from "@/lib/photos";
import { browser } from "@/lib/browser";

export async function uploadGroup(group: string, file: File) {
  const db = browser();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) throw Error();
  const path =
    "groups/" + group + "/" + user.id + "/" + crypto.randomUUID() + ".jpg";
  const { error } = await db.storage
    .from("chat-images")
    .upload(path, await compress(file), { contentType: "image/jpeg" });
  if (error) throw Error();
  return path;
}
export function GroupImage({
  path,
  cover = false,
}: {
  path: string;
  cover?: boolean;
}) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    let active = true,
      object = "";
    void browser()
      .storage.from("chat-images")
      .download(path)
      .then(({ data }) => {
        if (data && active) {
          object = URL.createObjectURL(data);
          setUrl(object);
        }
      });
    return () => {
      active = false;
      if (object) URL.revokeObjectURL(object);
    };
  }, [path]);
  return (
    <span
      className={
        cover
          ? "relative block h-20 shrink-0 overflow-hidden rounded-xl bg-white/5"
          : "relative block size-12 shrink-0 overflow-hidden rounded-full bg-white/5"
      }
    >
      {url && (
        <Image unoptimized fill alt="" src={url} className="object-cover" />
      )}
    </span>
  );
}
export function ChangePicture({ group }: { group: string }) {
  const [status, setStatus] = useState("");
  const router = useRouter();
  return (
    <details className="text-sm text-purple-200">
      <summary className="cursor-pointer py-2">Group pictures</summary>
      <p>These pictures are visible in the campus directory.</p>
      {["Photo", "Cover"].map((label) => (
        <label key={label} className="block py-2">
          {label}
          <input
            type="file"
            className="w-full"
            accept="image/jpeg,image/png,image/webp"
            disabled={status === "Uploading…"}
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              setStatus("Uploading…");
              try {
                const path = await uploadGroup(group, file);
                const { data } = await browser().rpc("group_picture", {
                  p_group: group,
                  p_cover: label === "Cover",
                  p_path: path,
                });
                if (!data) throw Error();
                setStatus("Updated.");
                router.refresh();
              } catch {
                setStatus("Could not upload. Choose a photo up to 5 MB.");
              }
            }}
          />
        </label>
      ))}
      <p role="status">{status}</p>
    </details>
  );
}
