"use client";
import { useState } from "react";
import Link from "next/link";
import { review, type Review } from "./actions";
import "@/components/form.css";

const options: Record<string, string[]> = {
  pending: ["approve", "reject"],
  approved: ["issue", "reject"],
  issued: ["sent", "revoke"],
  sent: ["revoke"],
  redeemed: ["revoke"],
};
const labels: Record<string, string> = {
  issue: "Generate credential",
  sent: "Mark sent",
};

export function Queue() {
  const [result, setResult] = useState<Review>({});
  const [busy, setBusy] = useState(false);
  const [offset, setOffset] = useState(0);
  const [notice, setNotice] = useState("");
  return (
    <main className="account max-w-xl mx-auto">
      <Link href="/profile" className="secondary">
        Back to Profile
      </Link>
      <h1>Password requests</h1>
      <form
        method="post"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          const form = e.currentTarget;
          const button = (e.nativeEvent as SubmitEvent)
            .submitter as HTMLButtonElement | null;
          const [op, id] = (button?.value || "list").split(":");
          const start = Number(
            button?.dataset.start ?? (op === "list" ? 0 : offset),
          );
          const data = Object.fromEntries(new FormData(form));
          for (const key of ["password", "code"])
            (form.elements.namedItem(key) as HTMLInputElement).value = "";
          setBusy(true);
          setNotice("");
          setResult({});
          try {
            setResult(await review({ ...data, op, id, offset: start }));
            setOffset(start);
          } catch {
            setNotice("Check the queue before retrying.");
          } finally {
            setBusy(false);
          }
        }}
      >
        <label>
          Find a request
          <input
            type="search"
            name="search"
            placeholder="University email"
            maxLength={254}
          />
        </label>
        <label>
          Status
          <select
            name="filter"
            className="block w-full rounded-xl bg-zinc-900 min-h-11 p-2"
          >
            <option value="">All statuses</option>
            {[
              ...Object.keys(options),
              "rejected",
              "revoked",
              "expired",
              "consumed",
            ].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <p className="text-zinc-400">
          Each action requires your password and a fresh authenticator code.
        </p>
        <label>
          Admin password
          <input
            type="password"
            required
            autoComplete="current-password"
            name="password"
          />
        </label>
        <label>
          Authenticator code
          <input
            required
            inputMode="numeric"
            pattern="[0-9]{6}"
            name="code"
            autoComplete="off"
          />
        </label>
        <button className="primary" disabled={busy}>
          {busy ? "Checking…" : "Review requests"}
        </button>
        {result.template && (
          <section className="grid gap-3">
            <p>
              Copy once and email only the address below. Mark sent after
              delivery. If lost, revoke it.
            </p>
            <pre className="whitespace-pre-wrap break-all text-sm">
              {result.template}
            </pre>
            <button
              className="secondary"
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(result.template!);
                  setNotice("Copied. Clear the clipboard after sending.");
                } catch {
                  setNotice("Select and copy the template manually.");
                }
              }}
            >
              Copy email
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => setResult({ requests: result.requests })}
            >
              Hide credential
            </button>
          </section>
        )}
        <p role="status">{result.error || notice}</p>
        {result.requests?.length === 0 && <p>No matching requests.</p>}
        {result.requests?.map((item) => (
          <article
            className="grid gap-3 p-4 rounded-2xl bg-purple-500/10 break-words"
            key={item.id}
          >
            <h2 className="break-all">{item.email}</h2>
            <p>
              {item.status} · {new Date(item.created_at).toLocaleString()}
            </p>
            {item.expires_at && (
              <p>Expiry · {new Date(item.expires_at).toLocaleString()}</p>
            )}
            <details>
              <summary className="min-h-11">History</summary>
              {item.history.map((h, i) => (
                <p key={i} className="break-all text-xs py-1">
                  {h.at} · {h.event} · {h.actor || "System"}
                </p>
              ))}
            </details>
            {options[item.status]?.map((op) => (
              <button
                className="secondary capitalize"
                value={op + ":" + item.id}
                key={op}
              >
                {labels[op] || op}
              </button>
            ))}
          </article>
        ))}
        {offset > 0 && (
          <button className="secondary" value="list" data-start={offset - 25}>
            Previous
          </button>
        )}
        {result.requests?.length === 25 && (
          <button className="secondary" value="list" data-start={offset + 25}>
            Next
          </button>
        )}
      </form>
    </main>
  );
}
