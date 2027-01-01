"use client";
import { useState } from "react";
import { Download } from "lucide-react";
import { browser } from "@/lib/browser";

export function ExportData() {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(false);
  async function download() {
    setBusy(true);
    setError(false);
    try {
      const db = browser();
      const {
        data: { user },
      } = await db.auth.getUser();
      if (!user) throw Error();
      const parts: BlobPart[] = ["["];
      let first = true;
      for (const section of [
        "profile",
        "swipes",
        "blocks",
        "memberships",
        "messages",
        "group_posts",
        "submissions",
      ]) {
        let cursor: string | null = null;
        for (;;) {
          const response: { data: unknown; error: unknown } = await db.rpc(
            "export_records",
            {
              p_section: section,
              p_after: cursor,
            },
          );
          if (response.error || !Array.isArray(response.data)) throw Error();
          for (const row of response.data) {
            if (
              typeof row?.cursor_id !== "string" ||
              !row.record_data ||
              row.cursor_id === cursor
            )
              throw Error();
            if (section === "profile" && row.record_data.id !== user.id)
              throw Error();
            parts.push(
              (first ? "" : ",") +
                JSON.stringify({ section, ...row.record_data }),
            );
            first = false;
            cursor = row.cursor_id;
          }
          if (response.data.length < 100) break;
        }
      }
      if ((await db.auth.getUser()).data.user?.id !== user.id) throw Error();
      const url = URL.createObjectURL(
        new Blob([...parts, "]"], { type: "application/json" }),
      );
      const a = document.createElement("a");
      a.href = url;
      a.download = "chitconnect.json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="rounded-2xl border border-white/10 p-4 text-sm">
      <button
        disabled={busy}
        onClick={download}
        className="flex min-h-11 items-center gap-2 font-semibold text-purple-200"
      >
        <Download size={18} />
        {busy ? "Preparing…" : "Download my data"}
      </button>
      <p className="text-zinc-400">
        Private JSON with your profile, activity, written messages and media
        references. Keep the file safe.
      </p>
      {error && (
        <p role="alert">Download failed. Check your connection and retry.</p>
      )}
    </section>
  );
}
