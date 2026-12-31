import { z } from "zod";
import { person } from "./schema.ts";
export const conversation = z.object({
  room: z.uuid(),
  person,
  matched: z.boolean(),
  starter: z.uuid(),
  requested: z.boolean(),
  replied: z.boolean(),
  request_status: z.enum(["pending", "accepted", "declined"]),
  preview: z.string().nullable(),
  activity: z.string(),
  unread: z.number(),
});
export type Conversation = z.infer<typeof conversation>;
export const inboxSchema = z.array(conversation);
