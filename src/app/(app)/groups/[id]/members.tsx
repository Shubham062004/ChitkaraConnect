"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Modal } from "@/components/modal";
import { useInbox } from "@/components/live";
import { browser } from "@/lib/browser";
import type { CampusGroup } from "@/lib/groups";
type Row = {
  student: string;
  display_name: string;
  role_name: string;
  member_state: string;
};
export function Members({ group }: { group: CampusGroup }) {
  const [open, setOpen] = useState(false),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const { me, rooms } = useInbox();
  const manage = group.owner || group.moderator;
  const router = useRouter();
  async function load() {
    setBusy(true);
    try {
      const { data, error } = await browser().rpc("group_roster", {
        p_group: group.id,
      });
      if (error) throw Error();
      setRows(data);
    } catch {
      setNotice("Could not load members.");
    } finally {
      setBusy(false);
    }
  }
  async function act(action: string, target?: string) {
    if (busy) return;
    if (
      ["transfer", "delete", "leave", "remove", "ban"].includes(action) &&
      !window.confirm("Confirm " + action + "?")
    )
      return;
    setBusy(true);
    setNotice("");
    try {
      const { error } = await browser().rpc("group_action", {
        p_group: group.id,
        p_action: action,
        p_target: target ?? null,
      });
      if (error) throw Error();
      if (["delete", "leave"].includes(action)) {
        router.replace("/groups");
        return;
      }
      setNotice("Updated.");
      await load();
      router.refresh();
    } catch {
      setNotice("Action unavailable. Check capacity and your role.");
    } finally {
      setBusy(false);
    }
  }
  function button(action: string, title: string, target?: string) {
    return (
      <button
        className="min-h-11 rounded-xl bg-white/10 px-3 text-xs"
        disabled={busy}
        onClick={() => act(action, target)}
      >
        {title}
      </button>
    );
  }
  return (
    <>
      <button
        className="min-h-11"
        onClick={() => {
          setOpen(true);
          setNotice("");
          void load();
        }}
      >
        Members
      </button>
      {open && (
        <Modal label="Members" onClose={() => setOpen(false)}>
          <h2 className="font-semibold">Group members</h2>
          <p role="status" className="text-sm text-purple-200">
            {busy ? "Updating…" : notice}
          </p>
          <div className="my-3 max-h-[56dvh] overflow-auto text-left">
            {rows.map((r) => (
              <article
                className="border-b border-white/10 py-3"
                key={r.student}
              >
                <p className="break-all">
                  {r.display_name} ·{" "}
                  {r.member_state === "active" ? r.role_name : r.member_state}
                </p>
                {manage &&
                  r.student !== me &&
                  r.role_name !== "Owner" &&
                  (group.owner || r.role_name !== "Moderator") && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {r.member_state === "requested" &&
                        button("approve", "Approve", r.student)}
                      {r.member_state === "active" && group.owner && (
                        <>
                          {button(
                            "moderator",
                            r.role_name === "Moderator"
                              ? "Demote"
                              : "Make moderator",
                            r.student,
                          )}
                          {button("transfer", "Transfer ownership", r.student)}
                        </>
                      )}
                      {r.member_state === "banned" ? (
                        button("unban", "Unban", r.student)
                      ) : (
                        <>
                          {button("remove", "Remove", r.student)}
                          {button("ban", "Ban", r.student)}
                        </>
                      )}
                    </div>
                  )}
              </article>
            ))}
            {manage && (
              <details>
                <summary className="cursor-pointer py-3 text-purple-200">
                  Invite connections
                </summary>
                {rooms
                  .filter(
                    (r) =>
                      r.request_status === "accepted" &&
                      !rows.some((x) => x.student === r.person.id),
                  )
                  .map((r) => (
                    <div key={r.room} className="my-1">
                      {button("invite", "Invite " + r.person.name, r.person.id)}
                    </div>
                  ))}
              </details>
            )}
          </div>
          <div className="flex justify-evenly">
            {group.owner
              ? button("delete", "Delete group")
              : button("leave", "Leave group")}
            <button className="px-3" onClick={() => setOpen(false)}>
              Close
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
