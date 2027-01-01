"use client";
import { useEffect, useState } from "react";
import { browser } from "@/lib/browser";

type Summary = {
  scope: string;
  students: number;
  groups: number;
  posts24h: number;
  open: number;
  appeals: number;
  restricted: number;
  dbTime: string;
  rls: boolean;
  realtime: boolean;
  settings: {
    maintenance: boolean;
    new_groups: boolean;
    stories: boolean;
    announcement: string;
  };
};
type Item = { id: string; name: string; limited: boolean };
type Audit = {
  actor: string;
  action: string;
  target: string | null;
  created_at: string;
};
const style = "rounded-xl bg-purple-500/15 px-3 py-3 text-sm text-purple-200";
async function call(action: string, value?: string, id?: string) {
  const { data, error } = await browser().rpc("manage_site", {
    p_action: action,
    p_target: id ?? null,
    p_value: value ?? null,
  });
  if (error) throw Error();
  return data;
}
export function Dashboard() {
  const [summary, setSummary] = useState<Summary>();
  const [items, setItems] = useState<Item[]>([]);
  const [audit, setAudit] = useState<Audit[]>([]);
  const [tab, setTab] = useState<"groups" | "students" | "audit">("students");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [term, setTerm] = useState("");
  useEffect(() => {
    let active = true;
    void call("summary")
      .then((data) => {
        if (active) setSummary(data);
      })
      .catch(() => {
        if (active) setStatus("Dashboard unavailable.");
      });
    return () => {
      active = false;
    };
  }, []);
  async function search(key: typeof tab = tab) {
    setBusy(true);
    setStatus("");
    setTab(key);
    setItems([]);
    setAudit([]);
    try {
      const result = await call(key, term.trim());
      if (key === "audit") setAudit(result);
      else setItems(result);
      if (!result.length) setStatus("No records found.");
    } catch {
      setStatus("Could not load records.");
    } finally {
      setBusy(false);
    }
  }
  async function update(action: string, value?: string, item?: Item) {
    if (
      busy ||
      !window.confirm(
        "Confirm " +
          action.replaceAll("_", " ") +
          (item ? " for " + item.name : "") +
          (value !== undefined ? " — " + (value || "clear") : "") +
          "?",
      )
    )
      return;
    setBusy(true);
    setStatus("");
    try {
      await call(action, value, item?.id);
      setSummary(await call("summary"));
      if (item || tab === "audit") await search();
      setStatus("Saved and recorded in the audit log.");
    } catch {
      setStatus("Action unavailable. Check access and refresh.");
    } finally {
      setBusy(false);
    }
  }
  if (!summary) return <p role="status">{status || "Loading overview…"}</p>;
  const s = summary.settings;
  return (
    <section className="mb-5 space-y-4">
      <h2 className="text-lg font-bold capitalize">{summary.scope} overview</h2>
      <div className="grid grid-cols-2 gap-2">
        {Object.entries({
          Students: summary.students,
          "Visible groups": summary.groups,
          "Open cases": summary.open,
          Appeals: summary.appeals,
          Restrictions: summary.restricted,
          "Group posts · 24h": summary.posts24h,
        }).map(([k, v]) => (
          <div className="rounded-2xl bg-white/5 p-3" key={k}>
            <p className="text-xs text-zinc-300">{k}</p>
            <strong className="text-xl">{v}</strong>
          </div>
        ))}
      </div>
      <details className="text-sm">
        <summary className="cursor-pointer py-3">System health</summary>
        <p>Database responded {new Date(summary.dbTime).toLocaleString()}</p>
        <p>
          Public table RLS · {summary.rls ? "Enabled" : "Check configuration"}
        </p>
        <p>
          Message publication ·{" "}
          {summary.realtime ? "Configured" : "Unavailable"}
        </p>
        <button className={style} onClick={() => location.reload()}>
          Refresh
        </button>
      </details>
      {summary.scope === "owner" && (
        <fieldset disabled={busy} className="space-y-3">
          <details>
            <summary className="cursor-pointer py-3">
              Feature and maintenance controls
            </summary>
            {(["stories", "new_groups", "maintenance"] as const).map((key) => (
              <label
                key={key}
                className="flex min-h-12 items-center justify-between capitalize"
              >
                {key.replace("_", " ")}
                <input
                  type="checkbox"
                  style={{ width: "auto" }}
                  checked={s[key]}
                  onChange={() => update(key, String(!s[key]))}
                />
              </label>
            ))}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void update(
                  "announcement",
                  String(new FormData(e.currentTarget).get("announcement")),
                );
              }}
            >
              <label>
                Campus announcement
                <input
                  name="announcement"
                  maxLength={300}
                  defaultValue={s.announcement}
                  placeholder="Leave blank to clear"
                />
              </label>
              <button className={style}>Save announcement</button>
            </form>
          </details>
          <details>
            <summary className="cursor-pointer py-3">
              Manage accounts, groups and audit records
            </summary>
            <label>
              Search by name or ID
              <input
                type="search"
                maxLength={100}
                value={term}
                onChange={(e) => setTerm(e.target.value)}
              />
            </label>
            <div className="flex flex-wrap gap-2">
              {(["students", "groups", "audit"] as const).map((k) => (
                <button
                  key={k}
                  className={style + " capitalize"}
                  onClick={() => search(k)}
                >
                  {k}
                </button>
              ))}
            </div>
            <div className="max-h-96 overflow-auto text-sm">
              {items.map((row) => (
                <article key={row.id} className="border-b border-white/10 py-3">
                  <p className="break-all">{row.name}</p>
                  <p className="mb-2 break-all text-xs text-zinc-400">
                    {row.id}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {(tab === "groups"
                      ? [row.limited ? "restore_group" : "hide"]
                      : row.limited
                        ? ["restore", "ban"]
                        : ["suspend", "ban"]
                    ).map((a) => (
                      <button
                        key={a}
                        className={style + " capitalize"}
                        onClick={() => update(a, undefined, row)}
                      >
                        {a === "suspend"
                          ? "Suspend 7 days"
                          : a.replace("_", " ")}
                      </button>
                    ))}
                  </div>
                </article>
              ))}
              {audit.map((row, i) => (
                <article
                  className="border-b border-white/10 py-3 text-xs break-all"
                  key={row.created_at + i}
                >
                  <p className="text-purple-200">
                    {row.action} · {new Date(row.created_at).toLocaleString()}
                  </p>
                  By {row.actor}
                  {row.target && <p>Target {row.target}</p>}
                </article>
              ))}
            </div>
          </details>
        </fieldset>
      )}
      <p role="status" className="text-sm text-purple-200">
        {status}
      </p>
    </section>
  );
}
