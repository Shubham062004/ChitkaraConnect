import { z } from "zod";
import { photo } from "./schema.ts";
export const message = z.object({
  id: z.uuid(),
  conversation_id: z.uuid(),
  sender: z.uuid(),
  snap_once: z.boolean().nullish(),
  opened_at: z.string().nullish(),
  expires_at: z.string().nullish(),
  attachment: z.string().nullish(),
  file_kind: z.string().nullish(),
  reply_to: z.uuid().nullish(),
  edited_at: z.string().nullish(),
  removed_at: z.string().nullish(),
  reactions: z.record(z.string(), z.string()).optional(),
  revision: z.number().optional(),
  body: z.string().nullable(),
  image: z.string().nullable(),
  created_at: z.string(),
  delivered_at: z.string().nullable(),
  seen_at: z.string().nullable(),
});
export type Message = z.infer<typeof message>;
export const outbound = z
  .object({
    room: z.uuid(),
    parent: z.uuid().optional(),
    id: z.uuid(),
    body: z.string().trim().min(1).max(2000).optional(),
    file: photo.optional(),
  })
  .refine((v) => !!v.body !== !!v.file);
export type Outbound = z.infer<typeof outbound>;
export const closure = z.object({ room: z.uuid(), block: z.boolean() });
export const limit = 30;
export function merge(old: Message[], more: Message[]) {
  const unique = new Map(old.map((m) => [m.id, m]));
  for (const m of more) {
    const existing = unique.get(m.id);
    unique.set(m.id, {
      ...(existing && (existing.revision ?? 0) > (m.revision ?? 0)
        ? existing
        : m),
      seen_at: m.seen_at ?? existing?.seen_at ?? null,
      delivered_at: m.delivered_at ?? existing?.delivered_at ?? null,
    });
  }
  return Array.from(unique.values()).sort(
    (a, b) =>
      a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id),
  );
}
